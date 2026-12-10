<?php

namespace App\Http\Controllers\Public;

use App\Enums\SubmissionStatus;
use App\Http\Controllers\Controller;
use App\Models\Submission;
use App\Models\SubmissionFile;
use App\Services\PrivateFileService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SubmissionFileController extends Controller
{
    public function __construct(
        private readonly PrivateFileService $fileService,
    ) {}

    public function store(Request $request, string $sessionToken): JsonResponse
    {
        $submission = Submission::with('instrumentVersion')
            ->where('session_token', $sessionToken)
            ->first();

        if (! $submission || ! $submission->instrumentVersion) {
            return response()->json(['message' => 'Sesión no encontrada.'], 404);
        }

        if ($submission->status === SubmissionStatus::Completed) {
            return response()->json(['message' => 'Esta sesión ya fue finalizada.'], 409);
        }

        $request->validate([
            'block_id' => ['required', 'string', 'max:64'],
            'file' => ['required', 'file'],
        ]);

        /** @var string $blockId */
        $blockId = $request->input('block_id');
        /** @var UploadedFile $uploaded */
        $uploaded = $request->file('file');

        $block = $this->findFileBlock($submission->instrumentVersion->schema_snapshot['blocks'] ?? [], $blockId);
        if (! $block) {
            throw ValidationException::withMessages([
                'block_id' => 'El bloque de archivo especificado no existe en esta versión.',
            ]);
        }

        $maxSizeKb = is_numeric($block['max_size_kb'] ?? null) ? (int) $block['max_size_kb'] : 5120;
        if (($uploaded->getSize() ?: 0) > ($maxSizeKb * 1024)) {
            throw ValidationException::withMessages([
                'file' => "El archivo excede el tamaño máximo permitido ({$maxSizeKb} KB).",
            ]);
        }

        $allowedMimes = is_array($block['allowed_mimes'] ?? null)
            ? array_values(array_filter($block['allowed_mimes'], 'is_string'))
            : ['application/pdf', 'image/png', 'image/jpeg'];

        $realMime = $this->fileService->detectRealMimeType($uploaded);
        if (! in_array($realMime, $allowedMimes, true)) {
            throw ValidationException::withMessages([
                'file' => "Tipo de archivo no permitido ({$realMime}).",
            ]);
        }

        $disk = (string) config('filesystems.default', 'local');
        $ext = $uploaded->getClientOriginalExtension();
        $filename = Str::uuid()->toString().($ext !== '' ? '.'.strtolower($ext) : '');
        $path = "submissions/{$submission->id}/{$filename}";

        Storage::disk($disk)->putFileAs("submissions/{$submission->id}", $uploaded, $filename);

        $fileRecord = SubmissionFile::create([
            'submission_id' => $submission->id,
            'block_id' => $blockId,
            'variable_code' => (string) ($block['variable_code'] ?? $blockId),
            'disk' => $disk,
            'path' => $path,
            'original_name' => $uploaded->getClientOriginalName(),
            'mime_type' => $realMime,
            'size_bytes' => $uploaded->getSize() ?: 0,
            'created_at' => now(),
        ]);

        return response()->json([
            'file_id' => $fileRecord->id,
            'variable_code' => $fileRecord->variable_code,
            'original_name' => $fileRecord->original_name,
            'mime_type' => $fileRecord->mime_type,
            'size_bytes' => $fileRecord->size_bytes,
        ], 201);
    }

    public function signedUrl(Submission $submission, SubmissionFile $submissionFile): JsonResponse
    {
        Gate::authorize('view', $submission);

        if ($submissionFile->submission_id !== $submission->id) {
            abort(404);
        }

        return response()->json([
            'url' => $this->fileService->temporaryDownloadUrl($submissionFile, 10),
            'expires_in_minutes' => 10,
        ]);
    }

    public function downloadSigned(SubmissionFile $submissionFile): StreamedResponse
    {
        if (! Storage::disk($submissionFile->disk)->exists($submissionFile->path)) {
            abort(404);
        }

        return Storage::disk($submissionFile->disk)->download(
            $submissionFile->path,
            $submissionFile->original_name,
        );
    }

    /**
     * @param  array<int, mixed>  $blocks
     * @return array<string, mixed>|null
     */
    private function findFileBlock(array $blocks, string $blockId): ?array
    {
        foreach ($blocks as $block) {
            if (! is_array($block)) {
                continue;
            }
            if (($block['type'] ?? null) === 'group' && is_array($block['children'] ?? null)) {
                $found = $this->findFileBlock($block['children'], $blockId);
                if ($found !== null) {
                    return $found;
                }
            }
            if (($block['type'] ?? null) === 'question_file' && ($block['block_id'] ?? null) === $blockId) {
                return $block;
            }
        }

        return null;
    }
}
