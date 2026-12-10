<?php

namespace App\Services\Llm;

use App\Contracts\LlmClientInterface;
use Illuminate\Support\Facades\Http;

class GeminiLlmClient implements LlmClientInterface
{
    public function __construct(
        private readonly string $apiKey,
        private readonly string $model,
        private readonly string $embeddingModel,
    ) {}

    public function generateFollowUp(string $questionLabel, string $answerText, array $context = []): ?string
    {
        if ($this->apiKey === '' || mb_strlen(trim($answerText)) < 10) {
            return null;
        }

        $prompt = "Eres un asistente de investigación cualitativa. Pregunta original: \"{$questionLabel}\". Respuesta del participante: \"{$answerText}\". Formula UNA sola repregunta breve, neutral y respetuosa en el mismo idioma para profundizar. Responde únicamente con la pregunta.";

        $response = Http::timeout(15)
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$this->model}:generateContent?key={$this->apiKey}", [
                'contents' => [
                    ['parts' => [['text' => $prompt]]],
                ],
            ]);

        if (! $response->successful()) {
            return null;
        }

        $text = $response->json('candidates.0.content.parts.0.text');

        return is_string($text) && trim($text) !== '' ? trim($text) : null;
    }

    public function embedText(string $text): array
    {
        $response = Http::timeout(15)
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$this->embeddingModel}:embedContent?key={$this->apiKey}", [
                'content' => ['parts' => [['text' => $text]]],
                'outputDimensionality' => 768,
            ]);

        $values = $response->json('embedding.values');
        if (! is_array($values) || count($values) !== 768) {
            return (new FakeLlmClient)->embedText($text);
        }

        return array_values(array_map('floatval', $values));
    }

    public function labelCluster(array $sampleTexts): string
    {
        if ($this->apiKey === '' || count($sampleTexts) === 0) {
            return (new FakeLlmClient)->labelCluster($sampleTexts);
        }

        $joined = implode("\n- ", array_slice($sampleTexts, 0, 8));
        $prompt = "Resume en una etiqueta temática corta (máximo 5 palabras) el tema común de estas respuestas:\n- {$joined}";

        $response = Http::timeout(15)
            ->post("https://generativelanguage.googleapis.com/v1beta/models/{$this->model}:generateContent?key={$this->apiKey}", [
                'contents' => [
                    ['parts' => [['text' => $prompt]]],
                ],
            ]);

        $text = $response->json('candidates.0.content.parts.0.text');

        return is_string($text) && trim($text) !== '' ? mb_substr(trim($text), 0, 150) : (new FakeLlmClient)->labelCluster($sampleTexts);
    }

    public function embeddingModelName(): string
    {
        return $this->embeddingModel;
    }
}
