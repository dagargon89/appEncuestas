<?php

namespace App\Services;

use App\Contracts\LlmClientInterface;
use App\Models\Instrument;
use App\Models\SubmissionAnswer;
use App\Models\SubmissionAnswerEmbedding;

class SemanticClusteringService
{
    public function __construct(
        private readonly LlmClientInterface $llm,
    ) {}

    /**
     * @return list<array{cluster_id: int, label: string, count: int, samples: list<string>}>
     */
    public function clusterVariable(Instrument $instrument, string $variableCode, int $k = 3): array
    {
        // Asegura embeddings generados para respuestas abiertas existentes de la variable
        $answers = SubmissionAnswer::where('instrument_id', $instrument->id)
            ->where('variable_code', $variableCode)
            ->whereNotNull('text_value')
            ->get();

        $model = $this->llm->embeddingModelName();

        foreach ($answers as $answer) {
            $text = trim((string) $answer->text_value);
            if (mb_strlen($text) < 15) {
                continue;
            }
            if (! SubmissionAnswerEmbedding::where('submission_answer_id', $answer->id)->exists()) {
                $vec = $this->llm->embedText($text);
                SubmissionAnswerEmbedding::create([
                    'instrument_id' => $instrument->id,
                    'submission_answer_id' => $answer->id,
                    'variable_code' => $variableCode,
                    'model' => $model,
                    'embedding' => '['.implode(',', $vec).']',
                    'created_at' => now(),
                ]);
            }
        }

        $records = SubmissionAnswerEmbedding::with('submissionAnswer')
            ->where('instrument_id', $instrument->id)
            ->where('variable_code', $variableCode)
            ->get();

        $n = $records->count();
        if ($n === 0) {
            return [];
        }

        $k = max(1, min($k, $n));

        /** @var list<list<float>> $vectors */
        $vectors = [];
        foreach ($records as $rec) {
            $vectors[] = $this->parseVector($rec->embedding);
        }

        // Inicialización determinística de centroides espaciados
        $centroids = [];
        for ($c = 0; $c < $k; $c++) {
            $centroids[$c] = $vectors[(int) floor($c * $n / $k)];
        }

        $assignments = array_fill(0, $n, 0);

        for ($iter = 0; $iter < 10; $iter++) {
            $changed = false;
            for ($i = 0; $i < $n; $i++) {
                $bestCluster = 0;
                $bestSim = -INF;
                for ($c = 0; $c < $k; $c++) {
                    $sim = $this->cosineSimilarity($vectors[$i], $centroids[$c]);
                    if ($sim > $bestSim) {
                        $bestSim = $sim;
                        $bestCluster = $c;
                    }
                }
                if ($assignments[$i] !== $bestCluster) {
                    $assignments[$i] = $bestCluster;
                    $changed = true;
                }
            }

            if (! $changed) {
                break;
            }

            // Recalcular centroides
            $dims = count($vectors[0]);
            for ($c = 0; $c < $k; $c++) {
                $sum = array_fill(0, $dims, 0.0);
                $count = 0;
                for ($i = 0; $i < $n; $i++) {
                    if ($assignments[$i] === $c) {
                        for ($d = 0; $d < $dims; $d++) {
                            $sum[$d] += $vectors[$i][$d];
                        }
                        $count++;
                    }
                }
                if ($count > 0) {
                    $centroids[$c] = array_map(fn (float $v): float => $v / $count, $sum);
                }
            }
        }

        /** @var array<int, list<SubmissionAnswerEmbedding>> $grouped */
        $grouped = [];
        foreach ($records->values() as $idx => $rec) {
            $grouped[$assignments[$idx]][] = $rec;
        }

        $summary = [];
        foreach ($grouped as $clusterId => $items) {
            $texts = array_values(array_filter(array_map(
                fn (SubmissionAnswerEmbedding $e): string => (string) ($e->submissionAnswer->text_value ?? ''),
                $items,
            )));
            $label = $this->llm->labelCluster($texts);

            foreach ($items as $item) {
                $item->update([
                    'cluster_id' => $clusterId + 1,
                    'cluster_label' => $label,
                ]);
            }

            $summary[] = [
                'cluster_id' => $clusterId + 1,
                'label' => $label,
                'count' => count($items),
                'samples' => array_slice($texts, 0, 3),
            ];
        }

        return $summary;
    }

    /**
     * @return list<float>
     */
    private function parseVector(string $literal): array
    {
        $trimmed = trim($literal, '[] ');
        if ($trimmed === '') {
            return [0.0];
        }

        return array_map('floatval', explode(',', $trimmed));
    }

    /**
     * @param  list<float>  $a
     * @param  list<float>  $b
     */
    private function cosineSimilarity(array $a, array $b): float
    {
        $dot = 0.0;
        $normA = 0.0;
        $normB = 0.0;
        $len = min(count($a), count($b));

        for ($i = 0; $i < $len; $i++) {
            $dot += $a[$i] * $b[$i];
            $normA += $a[$i] * $a[$i];
            $normB += $b[$i] * $b[$i];
        }

        $denom = sqrt($normA) * sqrt($normB);

        return $denom > 0.0 ? $dot / $denom : 0.0;
    }
}
