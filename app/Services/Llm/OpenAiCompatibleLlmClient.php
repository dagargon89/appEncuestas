<?php

namespace App\Services\Llm;

use App\Contracts\LlmClientInterface;
use Illuminate\Support\Facades\Http;

class OpenAiCompatibleLlmClient implements LlmClientInterface
{
    public function __construct(
        private readonly string $baseUrl,
        private readonly string $apiKey,
        private readonly string $model,
        private readonly string $embeddingModel,
    ) {}

    public function generateFollowUp(string $questionLabel, string $answerText, array $context = []): ?string
    {
        if (mb_strlen(trim($answerText)) < 10) {
            return null;
        }

        $url = rtrim($this->baseUrl !== '' ? $this->baseUrl : 'https://api.openai.com/v1', '/').'/chat/completions';

        $response = Http::timeout(15)
            ->withToken($this->apiKey)
            ->post($url, [
                'model' => $this->model,
                'messages' => [
                    ['role' => 'system', 'content' => 'Formula una sola repregunta cualitativa breve y neutral.'],
                    ['role' => 'user', 'content' => "Pregunta: {$questionLabel}\nRespuesta: {$answerText}"],
                ],
                'max_tokens' => 120,
            ]);

        $text = $response->json('choices.0.message.content');

        return is_string($text) && trim($text) !== '' ? trim($text) : null;
    }

    public function embedText(string $text): array
    {
        $url = rtrim($this->baseUrl !== '' ? $this->baseUrl : 'https://api.openai.com/v1', '/').'/embeddings';

        $response = Http::timeout(15)
            ->withToken($this->apiKey)
            ->post($url, [
                'model' => $this->embeddingModel,
                'input' => $text,
                'dimensions' => 768,
            ]);

        $values = $response->json('data.0.embedding');
        if (! is_array($values) || count($values) !== 768) {
            return (new FakeLlmClient)->embedText($text);
        }

        return array_values(array_map('floatval', $values));
    }

    public function labelCluster(array $sampleTexts): string
    {
        return (new FakeLlmClient)->labelCluster($sampleTexts);
    }

    public function embeddingModelName(): string
    {
        return $this->embeddingModel;
    }
}
