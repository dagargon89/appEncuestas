<?php

namespace App\Providers;

use App\Models\SubmissionFile;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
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
