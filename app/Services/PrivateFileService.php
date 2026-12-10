<?php

namespace App\Services;

use App\Models\SubmissionFile;
use finfo;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

class PrivateFileService
{
    public function detectRealMimeType(UploadedFile $file): string
    {
        $realPath = $file->getRealPath();
        if ($realPath !== false && is_file($realPath)) {
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $detected = $finfo->file($realPath);
            if (is_string($detected) && $detected !== '') {
                return $detected;
            }
        }

        return (string) ($file->getMimeType() ?? 'application/octet-stream');
    }

    public function temporaryDownloadUrl(SubmissionFile $file, int $minutes = 10): string
    {
        $diskName = $file->disk;
        $driver = config("filesystems.disks.{$diskName}.driver");

        if ($driver === 's3') {
            return Storage::disk($diskName)->temporaryUrl(
                $file->path,
                now()->addMinutes($minutes),
                ['ResponseContentDisposition' => 'attachment; filename="'.$file->original_name.'"'],
            );
        }

        return URL::temporarySignedRoute(
            'files.signed.download',
            now()->addMinutes($minutes),
            ['submissionFile' => $file->id],
        );
    }
}
