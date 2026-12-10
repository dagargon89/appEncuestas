<?php

namespace App\Providers;

use App\Contracts\LlmClientInterface;
use App\Models\SubmissionFile;
use App\Services\Llm\FakeLlmClient;
use App\Services\Llm\GeminiLlmClient;
use App\Services\Llm\OpenAiCompatibleLlmClient;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(LlmClientInterface::class, function (): LlmClientInterface {
            $driver = (string) config('ai.driver', 'fake');

            return match ($driver) {
                'gemini' => new GeminiLlmClient(
                    apiKey: (string) config('ai.api_key', ''),
                    model: (string) config('ai.model', 'gemini-2.0-flash'),
                    embeddingModel: (string) config('ai.embedding_model', 'text-embedding-004'),
                ),
                'openai' => new OpenAiCompatibleLlmClient(
                    baseUrl: (string) config('ai.base_url', 'https://api.openai.com/v1'),
                    apiKey: (string) config('ai.api_key', ''),
                    model: (string) config('ai.model', 'gpt-4o-mini'),
                    embeddingModel: (string) config('ai.embedding_model', 'text-embedding-3-small'),
                ),
                default => new FakeLlmClient,
            };
        });
    }

    public function boot(): void
    {
        RateLimiter::for('public-submissions', function (Request $request): array {
            $sessionToken = (string) ($request->route('session_token') ?? '');
            $limits = [
                Limit::perMinute(60)->by('ip:'.$request->ip()),
            ];

            if ($sessionToken !== '') {
                $limits[] = Limit::perMinute(30)->by('session:'.$sessionToken);
            }

            return $limits;
        });

        RateLimiter::for('public-events', function (Request $request): Limit {
            return Limit::perMinute(120)->by('events:'.$request->ip());
        });

        SubmissionFile::deleting(function (SubmissionFile $file): void {
            if ($file->path !== '' && Storage::disk($file->disk)->exists($file->path)) {
                Storage::disk($file->disk)->delete($file->path);
            }
        });
    }
}
