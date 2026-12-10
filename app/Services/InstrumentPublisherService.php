<?php

namespace App\Services;

use App\Enums\InstrumentStatus;
use App\Models\Instrument;
use App\Models\InstrumentVersion;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InstrumentPublisherService
{
    public function __construct(
        private readonly SchemaNormalizerService $normalizer,
        private readonly CodebookCompilerService $codebookCompiler,
    ) {}

    public function publish(Instrument $instrument): InstrumentVersion
    {
        return DB::transaction(function () use ($instrument): InstrumentVersion {
            /** @var Instrument $locked */
            $locked = Instrument::where('id', $instrument->id)->lockForUpdate()->firstOrFail();

            $normalized = $this->normalizer->normalize($locked->draft_schema);
            $this->validateIntegrity($normalized);

            $snapshot = $normalized;
            unset($snapshot['editor_doc']);

            $codebook = $this->codebookCompiler->compile($snapshot);

            /** @var int|null $maxVersion */
            $maxVersion = $locked->versions()->max('version_number');
            $nextVersion = ($maxVersion ?? 0) + 1;

            $version = InstrumentVersion::create([
                'instrument_id' => $locked->id,
                'version_number' => $nextVersion,
                'schema_snapshot' => $snapshot,
                'codebook_snapshot' => $codebook,
                'published_at' => now(),
            ]);

            $locked->update([
                'draft_schema' => $normalized,
                'active_version_id' => $version->id,
                'status' => InstrumentStatus::Published,
            ]);

            return $version;
        });
    }

    /**
     * @param  array<string, mixed>  $schema
     */
    private function validateIntegrity(array $schema): void
    {
        $errors = [];

        /** @var array<string, bool> $dimensionCodes */
        $dimensionCodes = [];
        foreach (is_array($schema['dimensions'] ?? null) ? $schema['dimensions'] : [] as $dim) {
            if (is_array($dim) && is_string($dim['code'] ?? null) && $dim['code'] !== '') {
                $dimensionCodes[$dim['code']] = true;
            }
        }

        $blockIds = [];
        $variableCodes = [];
        $questionCount = 0;

        $blocks = is_array($schema['blocks'] ?? null) ? $schema['blocks'] : [];
        $this->inspectBlocks($blocks, $dimensionCodes, $blockIds, $variableCodes, $questionCount, $errors);

        if ($questionCount === 0) {
            $errors['blocks'][] = 'El instrumento debe contener al menos una pregunta antes de publicarse.';
        }

        $logic = is_array($schema['logic'] ?? null) ? $schema['logic'] : [];
        foreach ($logic as $idx => $rule) {
            if (! is_array($rule)) {
                continue;
            }
            $targetId = (string) ($rule['target_block_id'] ?? '');
            if ($targetId === '' || ! isset($blockIds[$targetId])) {
                $errors["logic.$idx"][] = "La regla lógica #{$idx} apunta a un bloque inexistente ({$targetId}).";
            }
            foreach (is_array($rule['conditions'] ?? null) ? $rule['conditions'] : [] as $cond) {
                if (! is_array($cond)) {
                    continue;
                }
                $condVar = (string) ($cond['variable_code'] ?? '');
                if ($condVar === '' || ! isset($variableCodes[$condVar])) {
                    $errors["logic.$idx"][] = "La regla lógica #{$idx} referencia una variable inexistente ({$condVar}).";
                }
            }
        }

        if (count($errors) > 0) {
            throw ValidationException::withMessages($errors);
        }
    }

    /**
     * @param  array<int, mixed>  $blocks
     * @param  array<string, bool>  $dimensionCodes
     * @param  array<string, bool>  $blockIds
     * @param  array<string, bool>  $variableCodes
     * @param  array<string, list<string>>  $errors
     */
    private function inspectBlocks(
        array $blocks,
        array $dimensionCodes,
        array &$blockIds,
        array &$variableCodes,
        int &$questionCount,
        array &$errors,
    ): void {
        foreach ($blocks as $block) {
            if (! is_array($block) || ! is_string($block['block_id'] ?? null)) {
                continue;
            }

            $blockId = $block['block_id'];
            $blockIds[$blockId] = true;
            $type = (string) ($block['type'] ?? '');

            if ($type === 'group') {
                $children = is_array($block['children'] ?? null) ? $block['children'] : [];
                $this->inspectBlocks($children, $dimensionCodes, $blockIds, $variableCodes, $questionCount, $errors);

                continue;
            }

            if (in_array($type, ['content_markdown', 'page_break'], true)) {
                continue;
            }

            $questionCount++;

            if ($type === 'question_matrix') {
                $columns = is_array($block['columns'] ?? null) ? $block['columns'] : [];
                if (count($columns) === 0) {
                    $errors["blocks.$blockId"][] = 'La matriz debe tener al menos una columna numérica.';
                }
                $rows = is_array($block['rows'] ?? null) ? $block['rows'] : [];
                if (count($rows) === 0) {
                    $errors["blocks.$blockId"][] = 'La matriz debe tener al menos una fila.';
                }

                foreach ($rows as $row) {
                    if (! is_array($row)) {
                        continue;
                    }
                    $this->validateVariableAndDimension(
                        (string) ($row['variable_code'] ?? ''),
                        is_string($row['dimension_code'] ?? null) ? $row['dimension_code'] : null,
                        $blockId,
                        $dimensionCodes,
                        $variableCodes,
                        $errors,
                    );
                }

                continue;
            }

            $this->validateVariableAndDimension(
                (string) ($block['variable_code'] ?? ''),
                is_string($block['dimension_code'] ?? null) ? $block['dimension_code'] : null,
                $blockId,
                $dimensionCodes,
                $variableCodes,
                $errors,
            );
        }
    }

    /**
     * @param  array<string, bool>  $dimensionCodes
     * @param  array<string, bool>  $variableCodes
     * @param  array<string, list<string>>  $errors
     */
    private function validateVariableAndDimension(
        string $varCode,
        ?string $dimCode,
        string $blockId,
        array $dimensionCodes,
        array &$variableCodes,
        array &$errors,
    ): void {
        if ($varCode === '' || ! preg_match('/^[A-Z][A-Z0-9_]*$/', $varCode)) {
            $errors["variables.$blockId"][] = "El código de variable '{$varCode}' debe iniciar con letra mayúscula y usar solo A-Z, 0-9 y '_'.";
        } elseif (isset($variableCodes[$varCode])) {
            $errors['variables'][] = "El código de variable '{$varCode}' está duplicado.";
        } else {
            $variableCodes[$varCode] = true;
        }

        if ($dimCode !== null && $dimCode !== '' && ! isset($dimensionCodes[$dimCode])) {
            $errors["dimensions.$blockId"][] = "La dimensión '{$dimCode}' referenciada por '{$varCode}' no está definida.";
        }
    }
}
