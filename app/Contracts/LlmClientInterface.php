<?php

namespace App\Contracts;

interface LlmClientInterface
{
    /**
     * @param  array<string, mixed>  $context
     */
    public function generateFollowUp(string $questionLabel, string $answerText, array $context = []): ?string;

    /**
     * @return list<float>
     */
    public function embedText(string $text): array;

    /**
     * @param  list<string>  $sampleTexts
     */
    public function labelCluster(array $sampleTexts): string;

    public function embeddingModelName(): string;
}
