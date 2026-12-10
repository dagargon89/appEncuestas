<?php

use App\Http\Controllers\Public\AdaptiveFollowUpController;
use App\Http\Controllers\Public\InstrumentEventController;
use App\Http\Controllers\Public\PublicInstrumentController;
use App\Http\Controllers\Public\SubmissionController;
use App\Http\Controllers\Public\SubmissionFileController;
use Illuminate\Support\Facades\Route;

Route::prefix('public')->group(function () {
    Route::get('instruments/{slug}', [PublicInstrumentController::class, 'show'])
        ->name('api.public.instruments.show');

    Route::post('instruments/{slug}/events', [InstrumentEventController::class, 'store'])
        ->middleware('throttle:public-events')
        ->name('api.public.instruments.events.store');

    Route::middleware('throttle:public-submissions')->group(function () {
        Route::post('submissions', [SubmissionController::class, 'store'])
            ->name('api.public.submissions.store');
        Route::get('submissions/{session_token}', [SubmissionController::class, 'show'])
            ->name('api.public.submissions.show');
        Route::patch('submissions/{session_token}', [SubmissionController::class, 'update'])
            ->name('api.public.submissions.update');
        Route::post('submissions/{session_token}/files', [SubmissionFileController::class, 'store'])
            ->name('api.public.submissions.files.store');
        Route::post('submissions/{session_token}/followup', [AdaptiveFollowUpController::class, 'store'])
            ->name('api.public.submissions.followup');
        Route::post('submissions/{session_token}/complete', [SubmissionController::class, 'complete'])
            ->name('api.public.submissions.complete');
    });
});
