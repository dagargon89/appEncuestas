<?php

namespace App\Services;

use App\Enums\SubmissionStatus;
use App\Models\Instrument;
use App\Models\InstrumentVersion;
use App\Models\Submission;
use RuntimeException;
use ZipArchive;

class DatasetExportService
{
    public function buildZipPath(Instrument $instrument): string
    {
        $versions = $instrument->versions()->orderBy('version_number')->get();

        /** @var array<string, array<string, mixed>> $codebookByVar */
        $codebookByVar = [];
        /** @var array<string, array<string, mixed>> $dimensionsByCode */
        $dimensionsByCode = [];

        foreach ($versions as $version) {
            /** @var InstrumentVersion $version */
            $cb = $version->codebook_snapshot;
            foreach (is_array($cb['variables'] ?? null) ? $cb['variables'] : [] as $var) {
                if (is_array($var) && is_string($var['variable_code'] ?? null)) {
                    $codebookByVar[$var['variable_code']] = $var;
                }
            }
            foreach (is_array($cb['dimensions'] ?? null) ? $cb['dimensions'] : [] as $dim) {
                if (is_array($dim) && is_string($dim['code'] ?? null)) {
                    $dimensionsByCode[$dim['code']] = $dim;
                }
            }
        }

        $varCodes = array_keys($codebookByVar);
        $dimCodes = array_keys($dimensionsByCode);

        $baseHeaders = [
            'submission_id',
            'version_number',
            'wave',
            'subject_hash',
            'started_at',
            'completed_at',
            'duration_ms',
            'quality_flags',
        ];
        $scoreHeaders = array_map(fn (string $d): string => 'SCORE_'.$d, $dimCodes);
        $dataHeaders = [...$baseHeaders, ...$varCodes, ...$scoreHeaders];

        $codedCsv = $this->openMemoryCsv($dataHeaders);
        $labeledCsv = $this->openMemoryCsv($dataHeaders);

        $submissions = Submission::with(['instrumentVersion', 'respondentToken'])
            ->where('instrument_id', $instrument->id)
            ->where('status', SubmissionStatus::Completed->value)
            ->orderBy('completed_at')
            ->cursor();

        foreach ($submissions as $submission) {
            /** @var Submission $submission */
            $flags = is_array($submission->telemetry['quality_flags'] ?? null)
                ? implode('|', array_map('strval', $submission->telemetry['quality_flags']))
                : '';

            $baseRow = [
                $submission->id,
                $submission->instrumentVersion !== null ? $submission->instrumentVersion->version_number : '',
                $submission->respondentToken !== null ? ($submission->respondentToken->wave ?? '') : '',
                $submission->respondentToken !== null ? ($submission->respondentToken->subject_hash ?? '') : '',
                $submission->started_at?->toISOString() ?? '',
                $submission->completed_at?->toISOString() ?? '',
                (string) ($submission->telemetry['total_duration_ms'] ?? 0),
                $flags,
            ];

            $codedRow = $baseRow;
            $labeledRow = $baseRow;

            foreach ($varCodes as $code) {
                $val = $submission->answers_coded[$code] ?? null;
                $codedRow[] = $this->formatCellValue($val);
                $labeledRow[] = $this->formatLabeledValue($val, $codebookByVar[$code] ?? []);
            }

            foreach ($dimCodes as $dimCode) {
                $score = $submission->computed_scores[$dimCode] ?? '';
                $codedRow[] = is_scalar($score) ? (string) $score : '';
                $labeledRow[] = is_scalar($score) ? (string) $score : '';
            }

            fputcsv($codedCsv, $codedRow);
            fputcsv($labeledCsv, $labeledRow);
        }

        $codebookCsv = $this->openMemoryCsv([
            'variable_code',
            'label',
            'type',
            'dimension_code',
            'is_reversed',
            'weight',
            'min',
            'max',
            'value_labels',
            'missing_code',
        ]);

        foreach ($codebookByVar as $var) {
            $valueLabels = is_array($var['value_labels'] ?? null)
                ? json_encode($var['value_labels'], JSON_UNESCAPED_UNICODE)
                : '{}';

            fputcsv($codebookCsv, [
                (string) ($var['variable_code'] ?? ''),
                (string) ($var['label'] ?? ''),
                (string) ($var['type'] ?? ''),
                (string) ($var['dimension_code'] ?? ''),
                ! empty($var['is_reversed']) ? 'true' : 'false',
                (string) ($var['weight'] ?? 1),
                isset($var['min']) ? (string) $var['min'] : '',
                isset($var['max']) ? (string) $var['max'] : '',
                $valueLabels ?: '{}',
                (string) ($var['missing_code'] ?? -99),
            ]);
        }

        $tmpPath = tempnam(sys_get_temp_dir(), 'appencuestas_export_');
        if ($tmpPath === false) {
            throw new RuntimeException('No se pudo crear el archivo temporal ZIP.');
        }

        $zipPath = $tmpPath.'.zip';
        @unlink($tmpPath);

        $zip = new ZipArchive;
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('No se pudo abrir el archivo ZIP para escritura.');
        }

        $zip->addFromString('datos_codificados.csv', $this->readAndCloseMemoryCsv($codedCsv));
        $zip->addFromString('datos_etiquetados.csv', $this->readAndCloseMemoryCsv($labeledCsv));
        $zip->addFromString('codebook.csv', $this->readAndCloseMemoryCsv($codebookCsv));
        $zip->close();

        return $zipPath;
    }

    /**
     * @param  list<string>  $headers
     * @return resource
     */
    private function openMemoryCsv(array $headers)
    {
        $handle = fopen('php://temp', 'r+');
        if ($handle === false) {
            throw new RuntimeException('No se pudo abrir el stream en memoria.');
        }
        fputcsv($handle, $headers);

        return $handle;
    }

    /**
     * @param  resource  $handle
     */
    private function readAndCloseMemoryCsv($handle): string
    {
        rewind($handle);
        $contents = stream_get_contents($handle);
        fclose($handle);

        return $contents !== false ? $contents : '';
    }

    private function formatCellValue(mixed $val): string
    {
        if ($val === null) {
            return '';
        }
        if (is_array($val)) {
            return implode('|', array_map('strval', $val));
        }

        return is_scalar($val) ? (string) $val : '';
    }

    /**
     * @param  array<string, mixed>  $varDef
     */
    private function formatLabeledValue(mixed $val, array $varDef): string
    {
        if ($val === null) {
            return '';
        }

        $labels = is_array($varDef['value_labels'] ?? null) ? $varDef['value_labels'] : [];
        if (count($labels) === 0) {
            return $this->formatCellValue($val);
        }

        if (is_array($val)) {
            return implode('|', array_map(fn (mixed $item): string => (string) ($labels[(string) $item] ?? $item), $val));
        }

        $key = is_float($val) && floor($val) === $val ? (string) (int) $val : (string) $val;

        return (string) ($labels[$key] ?? $key);
    }
}
