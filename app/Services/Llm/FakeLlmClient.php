<?php

namespace App\Services\Llm;

use App\Contracts\LlmClientInterface;

class FakeLlmClient implements LlmClientInterface
{
    private const DIMS = 768;

    public function generateFollowUp(string $questionLabel, string $answerText, array $context = []): ?string
    {
        $clean = trim($answerText);
        if (mb_strlen($clean) < 10) {
            return null;
        }

        $excerpt = mb_substr($clean, 0, 60);

        return "¿Podrías detallar un poco más a qué te refieres con \"{$excerpt}\" y qué impacto ha tenido en tu rutina?";
    }

    public function embedText(string $text): array
    {
        $vec = array_fill(0, self::DIMS, 0.0);
        $tokens = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($text)) ?: [];
        $tokens = array_values(array_filter($tokens, fn (string $t): bool => mb_strlen($t) >= 3));

        if (count($tokens) === 0) {
            $vec[0] = 1.0;

            return $vec;
        }

        foreach ($tokens as $token) {
            $idx = abs(crc32($token)) % self::DIMS;
            $vec[$idx] += 1.0;
        }

        $norm = sqrt(array_sum(array_map(fn (float $v): float => $v * $v, $vec)));
        if ($norm <= 0.0) {
            $vec[0] = 1.0;

            return $vec;
        }

        return array_map(fn (float $v): float => round($v / $norm, 6), $vec);
    }

    public function labelCluster(array $sampleTexts): string
    {
        $freq = [];
        foreach ($sampleTexts as $text) {
            $tokens = preg_split('/[^\p{L}]+/u', mb_strtolower($text)) ?: [];
            foreach ($tokens as $t) {
                if (mb_strlen($t) < 4) {
                    continue;
                }
                $freq[$t] = ($freq[$t] ?? 0) + 1;
            }
        }

        arsort($freq);
        $top = array_slice(array_keys($freq), 0, 3);

        return count($top) > 0
            ? 'Tema: '.implode(', ', $top)
            : 'Tema general';
    }

    public function embeddingModelName(): string
    {
        return 'fake-local-768';
    }
}
