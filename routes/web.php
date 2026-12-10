<?php

use App\Http\Controllers\AccountPendingController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\InstrumentAnalyticsController;
use App\Http\Controllers\InstrumentBuilderController;
use App\Http\Controllers\InstrumentCodebookController;
use App\Http\Controllers\InstrumentController;
use App\Http\Controllers\InstrumentPublishController;
use App\Http\Controllers\Public\PublicInstrumentController;
use App\Http\Controllers\Public\SubmissionFileController;
use App\Http\Controllers\RespondentTokenController;
use App\Http\Controllers\SubmissionInspectorController;
use App\Http\Controllers\WebhookEndpointController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceMemberController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::get('f/{slug}', [PublicInstrumentController::class, 'render'])->name('public.instruments.render');
Route::get('files/signed/{submissionFile}', [SubmissionFileController::class, 'downloadSigned'])
    ->middleware('signed')
    ->name('files.signed.download');

Route::middleware(['auth'])->group(function () {
    Route::get('cuenta-pendiente', [AccountPendingController::class, 'show'])->name('account.pending');
});

Route::middleware(['auth', 'approved', 'admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('users', [AdminUserController::class, 'index'])->name('users.index');
    Route::post('users', [AdminUserController::class, 'store'])->name('users.store');
    Route::patch('users/{user}', [AdminUserController::class, 'update'])->name('users.update');
});

Route::middleware(['auth', 'approved'])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    Route::get('workspaces', [WorkspaceController::class, 'index'])->name('workspaces.index');
    Route::post('workspaces', [WorkspaceController::class, 'store'])->name('workspaces.store');
    Route::get('workspaces/{workspace}', [WorkspaceController::class, 'show'])->name('workspaces.show');
    Route::patch('workspaces/{workspace}', [WorkspaceController::class, 'update'])->name('workspaces.update');
    Route::delete('workspaces/{workspace}', [WorkspaceController::class, 'destroy'])->name('workspaces.destroy');

    Route::get('workspaces/{workspace}/members', [WorkspaceMemberController::class, 'index'])->name('workspaces.members.index');
    Route::post('workspaces/{workspace}/members', [WorkspaceMemberController::class, 'store'])->name('workspaces.members.store');
    Route::patch('workspaces/{workspace}/members/{user}', [WorkspaceMemberController::class, 'update'])->name('workspaces.members.update');
    Route::delete('workspaces/{workspace}/members/{user}', [WorkspaceMemberController::class, 'destroy'])->name('workspaces.members.destroy');

    Route::post('workspaces/{workspace}/instruments', [InstrumentController::class, 'store'])->name('workspaces.instruments.store');
    Route::get('instruments/{instrument}', [InstrumentController::class, 'show'])->name('instruments.show');
    Route::patch('instruments/{instrument}', [InstrumentController::class, 'update'])->name('instruments.update');
    Route::delete('instruments/{instrument}', [InstrumentController::class, 'destroy'])->name('instruments.destroy');

    Route::get('instruments/{instrument}/builder', [InstrumentBuilderController::class, 'edit'])->name('instruments.builder');
    Route::patch('instruments/{instrument}/draft', [InstrumentBuilderController::class, 'saveDraft'])->name('instruments.draft.save');
    Route::get('instruments/{instrument}/preview', [InstrumentBuilderController::class, 'preview'])->name('instruments.preview');
    Route::post('instruments/{instrument}/publish', [InstrumentPublishController::class, 'store'])->name('instruments.publish');

    Route::get('instruments/{instrument}/tokens', [RespondentTokenController::class, 'index'])->name('instruments.tokens.index');
    Route::post('instruments/{instrument}/tokens', [RespondentTokenController::class, 'store'])->name('instruments.tokens.store');
    Route::patch('instruments/{instrument}/tokens/require', [RespondentTokenController::class, 'toggleRequireToken'])->name('instruments.tokens.require');
    Route::get('instruments/{instrument}/tokens/export', [RespondentTokenController::class, 'exportCsv'])->name('instruments.tokens.export');

    Route::get('instruments/{instrument}/analytics', [InstrumentAnalyticsController::class, 'show'])->name('instruments.analytics');
    Route::post('instruments/{instrument}/analytics/cluster', [InstrumentAnalyticsController::class, 'cluster'])->name('instruments.analytics.cluster');
    Route::get('instruments/{instrument}/export', [InstrumentAnalyticsController::class, 'exportZip'])->name('instruments.export');
    Route::get('instruments/{instrument}/codebook', [InstrumentCodebookController::class, 'show'])->name('instruments.codebook');
    Route::get('instruments/{instrument}/submissions', [SubmissionInspectorController::class, 'index'])->name('instruments.submissions.index');
    Route::get('instruments/{instrument}/submissions/{submission}', [SubmissionInspectorController::class, 'show'])->name('instruments.submissions.show');

    Route::get('instruments/{instrument}/webhooks', [WebhookEndpointController::class, 'index'])->name('instruments.webhooks.index');
    Route::post('instruments/{instrument}/webhooks', [WebhookEndpointController::class, 'store'])->name('instruments.webhooks.store');
    Route::patch('instruments/{instrument}/webhooks/{webhookEndpoint}/toggle', [WebhookEndpointController::class, 'toggle'])->name('instruments.webhooks.toggle');
    Route::delete('instruments/{instrument}/webhooks/{webhookEndpoint}', [WebhookEndpointController::class, 'destroy'])->name('instruments.webhooks.destroy');
    Route::post('instruments/{instrument}/webhooks/deliveries/{webhookDelivery}/retry', [WebhookEndpointController::class, 'retryDelivery'])->name('instruments.webhooks.retry');

    Route::get('submissions/{submission}/files/{submissionFile}/url', [SubmissionFileController::class, 'signedUrl'])->name('submissions.files.url');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
