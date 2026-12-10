<?php

namespace App\Jobs;

use App\Contracts\LlmClientInterface;
use App\Models\SubmissionAnswer;
use App\Models\SubmissionAnswerEmbedding;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class GenerateAnswerEmbeddingJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public function __construct(
        public readonly string $submissionId,
    ) {}

    public function handle(LlmClientInterface $llm): void
    {
        $answers = SubmissionAnswer::where('submission_id', $this->submissionId)
            ->whereNotNull('text_value')
            ->get();

        $model = $llm->embeddingModelName();

        foreach ($answers as $answer) {
            $text = trim((string) $answer->text_value);
            if (mb_strlen($text) < 15) {
                continue;
            }

            $vector = $llm->embedText($text);
            $vectorLiteral = '['.implode(',', $vector).']';

            SubmissionAnswerEmbedding::updateOrCreate(
                ['submission_answer_id' => $answer->id],
                [
                    'instrument_id' => $answer->instrument_id,
                    'variable_code' => $answer->variable_code,
                    'model' => $model,
                    'embedding' => $vectorLiteral,
                    'created_at' => now(),
                ],
            );
        }
    }
}
