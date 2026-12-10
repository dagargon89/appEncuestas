<?php

use App\Http\Controllers\InstrumentBuilderController;
use App\Http\Controllers\InstrumentController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceMemberController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');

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
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
