<?php

namespace App\Services;

use Illuminate\Support\Str;

class SchemaNormalizerService
{
    /**
     * @var array<string, string>
     */
    private const TIPTAP_TO_CANONICAL = [
        'questionShortText' => 'question_short_text',
        'questionLongText' => 'question_long_text',
        'questionNumber' => 'question_number',
        'questionSingleChoice' => 'question_single_choice',
        'questionMultiChoice' => 'question_multi_choice',
        'questionLikert' => 'question_likert',
        'questionMatrix' => 'question_matrix',
        'questionFile' => 'question_file',
        'questionConsent' => 'question_consent',
        'questionDropdown' => 'question_dropdown',
        'questionDate' => 'question_date',
        'questionEmail' => 'question_email',
        'questionPhone' => 'question_phone',
        'questionBoolean' => 'question_boolean',
        'questionNps' => 'question_nps',
        'questionRating' => 'question_rating',
        'questionSlider' => 'question_slider',
        'questionRanking' => 'question_ranking',
        'questionUrl' => 'question_url',
        'questionSignature' => 'question_signature',
        'hiddenField' => 'hidden_field',
        'contentCallout' => 'content_callout',
        'pageBreak' => 'page_break',
        'questionGroup' => 'group',
    ];

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function normalize(array $payload): array
    {
        /** @var array<string, mixed> $meta */
        $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];

        /** @var list<array<string, mixed>> $dimensions */
        $dimensions = $this->normalizeDimensions($payload['dimensions'] ?? []);

        /** @var list<array<string, mixed>> $logic */
        $logic = $this->normalizeLogic($payload['logic'] ?? []);

        $seenBlockIds = [];
        $variables = [];
        $questionSeq = 0;

        /** @var array<string, mixed>|null $editorDoc */
        $editorDoc = is_array($payload['editor_doc'] ?? null) ? $payload['editor_doc'] : null;

        if ($editorDoc !== null && is_array($editorDoc['content'] ?? null)) {
            [$normalizedNodes, $blocks] = $this->extractFromTiptapNodes(
                $editorDoc['content'],
                $seenBlockIds,
                $variables,
                $questionSeq,
            );
            $editorDoc['type'] = 'doc';
            $editorDoc['content'] = $normalizedNodes;
        } else {
            $rawBlocks = is_array($payload['blocks'] ?? null) ? $payload['blocks'] : [];
            $blocks = $this->normalizeCanonicalBlocks(
                $rawBlocks,
                $seenBlockIds,
                $variables,
                $questionSeq,
            );
        }

        $defaultLocale = is_string($payload['default_locale'] ?? null) && trim($payload['default_locale']) !== ''
            ? trim($payload['default_locale'])
            : 'es';

        $availableLocales = is_array($payload['available_locales'] ?? null)
            ? array_values(array_unique(array_filter($payload['available_locales'], fn (mixed $v): bool => is_string($v) && trim($v) !== '')))
            : [$defaultLocale];
        if (! in_array($defaultLocale, $availableLocales, true)) {
            array_unshift($availableLocales, $defaultLocale);
        }

        $translations = is_array($payload['translations'] ?? null) ? $payload['translations'] : [];

        return [
            'schema_version' => '1.0',
            'default_locale' => $defaultLocale,
            'available_locales' => $availableLocales,
            'translations' => $translations,
            'meta' => $meta,
            'dimensions' => $dimensions,
            'variables' => $variables,
            'blocks' => $blocks,
            'logic' => $logic,
            'editor_doc' => $editorDoc ?? ['type' => 'doc', 'content' => []],
        ];
    }

    /**
     * @param  array<int, mixed>  $nodes
     * @param  array<string, bool>  $seenBlockIds
     * @param  list<array<string, mixed>>  $variables
     * @return array{0: list<array<string, mixed>>, 1: list<array<string, mixed>>}
     */
    private function extractFromTiptapNodes(
        array $nodes,
        array &$seenBlockIds,
        array &$variables,
        int &$questionSeq,
    ): array {
        $normalizedNodes = [];
        $blocks = [];

        foreach ($nodes as $node) {
            if (! is_array($node) || ! is_string($node['type'] ?? null)) {
                continue;
            }

            $nodeType = $node['type'];

            if (isset(self::TIPTAP_TO_CANONICAL[$nodeType])) {
                $canonicalType = self::TIPTAP_TO_CANONICAL[$nodeType];
                /** @var array<string, mixed> $attrs */
                $attrs = is_array($node['attrs'] ?? null) ? $node['attrs'] : [];
                $blockId = $this->ensureUniqueUuid($attrs['block_id'] ?? null, $seenBlockIds);
                $attrs['block_id'] = $blockId;

                if ($canonicalType === 'group') {
                    $rawChildren = is_array($node['content'] ?? null) ? $node['content'] : [];
                    [$childNodes, $childBlocks] = $this->extractFromTiptapNodes(
                        $rawChildren,
                        $seenBlockIds,
                        $variables,
                        $questionSeq,
                    );

                    $block = [
                        'block_id' => $blockId,
                        'type' => 'group',
                        'title' => (string) ($attrs['title'] ?? 'Grupo de preguntas'),
                        'randomize_children' => (bool) ($attrs['randomize_children'] ?? false),
                        'children' => $childBlocks,
                    ];

                    $node['attrs'] = [
                        'block_id' => $blockId,
                        'title' => $block['title'],
                        'randomize_children' => $block['randomize_children'],
                    ];
                    $node['content'] = $childNodes;
                    $normalizedNodes[] = $node;
                    $blocks[] = $block;

                    continue;
                }

                if ($canonicalType === 'page_break') {
                    $block = [
                        'block_id' => $blockId,
                        'type' => 'page_break',
                        'label' => (string) ($attrs['label'] ?? 'Nueva página'),
                    ];
                    $node['attrs'] = [
                        'block_id' => $blockId,
                        'label' => $block['label'],
                    ];
                    $normalizedNodes[] = $node;
                    $blocks[] = $block;

                    continue;
                }

                if ($canonicalType === 'content_callout') {
                    $tone = in_array($attrs['tone'] ?? null, ['info', 'warning', 'success'], true)
                        ? (string) $attrs['tone']
                        : 'info';
                    $block = [
                        'block_id' => $blockId,
                        'type' => 'content_callout',
                        'tone' => $tone,
                        'title' => (string) ($attrs['title'] ?? 'Instrucción importante'),
                        'content' => (string) ($attrs['content'] ?? ''),
                    ];
                    $node['attrs'] = [
                        'block_id' => $blockId,
                        'tone' => $block['tone'],
                        'title' => $block['title'],
                        'content' => $block['content'],
                    ];
                    $normalizedNodes[] = $node;
                    $blocks[] = $block;

                    continue;
                }

                $block = $this->normalizeQuestionBlock(
                    $canonicalType,
                    $blockId,
                    $attrs,
                    $variables,
                    $questionSeq,
                );

                $node['attrs'] = $this->blockToNodeAttrs($block);
                $normalizedNodes[] = $node;
                $blocks[] = $block;

                continue;
            }

            // Contenido Markdown / texto libre (paragraph, heading, bulletList, orderedList, blockquote)
            $markdown = $this->tiptapTextNodeToMarkdown($node);
            $normalizedNodes[] = $node;

            if (trim($markdown) !== '') {
                $existingId = is_array($node['attrs'] ?? null) ? ($node['attrs']['block_id'] ?? null) : null;
                $blockId = $this->ensureUniqueUuid($existingId, $seenBlockIds);
                $blocks[] = [
                    'block_id' => $blockId,
                    'type' => 'content_markdown',
                    'content' => $markdown,
                ];
            }
        }

        return [$normalizedNodes, $blocks];
    }

    /**
     * @param  array<int, mixed>  $rawBlocks
     * @param  array<string, bool>  $seenBlockIds
     * @param  list<array<string, mixed>>  $variables
     * @return list<array<string, mixed>>
     */
    private function normalizeCanonicalBlocks(
        array $rawBlocks,
        array &$seenBlockIds,
        array &$variables,
        int &$questionSeq,
    ): array {
        $blocks = [];

        foreach ($rawBlocks as $raw) {
            if (! is_array($raw) || ! is_string($raw['type'] ?? null)) {
                continue;
            }

            $type = $raw['type'];
            $blockId = $this->ensureUniqueUuid($raw['block_id'] ?? null, $seenBlockIds);

            if ($type === 'content_markdown') {
                $blocks[] = [
                    'block_id' => $blockId,
                    'type' => 'content_markdown',
                    'content' => (string) ($raw['content'] ?? ''),
                ];

                continue;
            }

            if ($type === 'page_break') {
                $blocks[] = [
                    'block_id' => $blockId,
                    'type' => 'page_break',
                    'label' => (string) ($raw['label'] ?? 'Nueva página'),
                ];

                continue;
            }

            if ($type === 'content_callout') {
                $tone = in_array($raw['tone'] ?? null, ['info', 'warning', 'success'], true)
                    ? (string) $raw['tone']
                    : 'info';
                $blocks[] = [
                    'block_id' => $blockId,
                    'type' => 'content_callout',
                    'tone' => $tone,
                    'title' => (string) ($raw['title'] ?? 'Instrucción importante'),
                    'content' => (string) ($raw['content'] ?? ''),
                ];

                continue;
            }

            if ($type === 'group') {
                $children = is_array($raw['children'] ?? null) ? $raw['children'] : [];
                $blocks[] = [
                    'block_id' => $blockId,
                    'type' => 'group',
                    'title' => (string) ($raw['title'] ?? 'Grupo de preguntas'),
                    'randomize_children' => (bool) ($raw['randomize_children'] ?? false),
                    'children' => $this->normalizeCanonicalBlocks($children, $seenBlockIds, $variables, $questionSeq),
                ];

                continue;
            }

            if (in_array($type, self::TIPTAP_TO_CANONICAL, true)) {
                $blocks[] = $this->normalizeQuestionBlock($type, $blockId, $raw, $variables, $questionSeq);
            }
        }

        return $blocks;
    }

    /**
     * @param  array<string, mixed>  $attrs
     * @param  list<array<string, mixed>>  $variables
     * @return array<string, mixed>
     */
    private function normalizeQuestionBlock(
        string $type,
        string $blockId,
        array $attrs,
        array &$variables,
        int &$questionSeq,
    ): array {
        $questionSeq++;
        $label = (string) ($attrs['label'] ?? 'Pregunta sin título');
        $helpText = isset($attrs['help_text']) ? (string) $attrs['help_text'] : '';
        $required = (bool) ($attrs['required'] ?? false);
        $clearOnHide = array_key_exists('clear_value_on_hide', $attrs)
            ? (bool) $attrs['clear_value_on_hide']
            : true;

        $base = [
            'block_id' => $blockId,
            'type' => $type,
            'label' => $label,
            'help_text' => $helpText,
            'required' => $required,
            'clear_value_on_hide' => $clearOnHide,
        ];

        if ($type === 'question_matrix') {
            $columns = $this->normalizeMatrixColumns($attrs['columns'] ?? []);
            $rows = $this->normalizeMatrixRows($attrs['rows'] ?? [], $questionSeq);

            foreach ($rows as $row) {
                $variables[] = [
                    'variable_code' => $row['variable_code'],
                    'block_id' => $blockId,
                    'row_id' => $row['id'],
                    'type' => 'question_matrix_row',
                    'label' => $row['label'],
                    'dimension_code' => $row['dimension_code'],
                    'is_reversed' => $row['is_reversed'],
                    'weight' => $row['weight'],
                ];
            }

            return [
                ...$base,
                'columns' => $columns,
                'rows' => $rows,
            ];
        }

        $rawVarCode = trim((string) ($attrs['variable_code'] ?? ''));
        $variableCode = $rawVarCode !== '' ? $rawVarCode : sprintf('Q%03d', $questionSeq);
        $dimensionCode = isset($attrs['dimension_code']) && trim((string) $attrs['dimension_code']) !== ''
            ? trim((string) $attrs['dimension_code'])
            : null;
        $isReversed = (bool) ($attrs['is_reversed'] ?? false);
        $weight = is_numeric($attrs['weight'] ?? null) ? (float) $attrs['weight'] : 1.0;

        $variables[] = [
            'variable_code' => $variableCode,
            'block_id' => $blockId,
            'row_id' => null,
            'type' => $type,
            'label' => $label,
            'dimension_code' => $dimensionCode,
            'is_reversed' => $isReversed,
            'weight' => $weight,
        ];

        $question = [
            ...$base,
            'variable_code' => $variableCode,
            'dimension_code' => $dimensionCode,
            'is_reversed' => $isReversed,
            'weight' => $weight,
        ];

        if (in_array($type, ['question_single_choice', 'question_multi_choice', 'question_likert', 'question_dropdown', 'question_ranking'], true)) {
            $question['options'] = $this->normalizeOptions($attrs['options'] ?? [], $type === 'question_likert');
        }

        if ($type === 'question_number') {
            $question['min'] = is_numeric($attrs['min'] ?? null) ? (float) $attrs['min'] : null;
            $question['max'] = is_numeric($attrs['max'] ?? null) ? (float) $attrs['max'] : null;
            $question['step'] = is_numeric($attrs['step'] ?? null) ? (float) $attrs['step'] : 1;
        }

        if ($type === 'question_consent') {
            $question['consent_text'] = (string) ($attrs['consent_text'] ?? 'He leído y acepto los términos y el aviso de privacidad.');
        }

        if ($type === 'question_date') {
            $question['min_date'] = is_string($attrs['min_date'] ?? null) && trim($attrs['min_date']) !== '' ? trim($attrs['min_date']) : null;
            $question['max_date'] = is_string($attrs['max_date'] ?? null) && trim($attrs['max_date']) !== '' ? trim($attrs['max_date']) : null;
            $question['include_time'] = (bool) ($attrs['include_time'] ?? false);
        }

        if ($type === 'question_boolean') {
            $question['yes_label'] = is_string($attrs['yes_label'] ?? null) && trim($attrs['yes_label']) !== '' ? trim($attrs['yes_label']) : 'Sí';
            $question['no_label'] = is_string($attrs['no_label'] ?? null) && trim($attrs['no_label']) !== '' ? trim($attrs['no_label']) : 'No';
        }

        if ($type === 'question_nps') {
            $question['min'] = 0.0;
            $question['max'] = 10.0;
            $question['min_label'] = (string) ($attrs['min_label'] ?? 'Nada probable');
            $question['max_label'] = (string) ($attrs['max_label'] ?? 'Muy probable');
        }

        if ($type === 'question_rating') {
            $maxStars = is_numeric($attrs['max'] ?? null) ? (int) $attrs['max'] : 5;
            $question['min'] = 1.0;
            $question['max'] = (float) max(3, min(10, $maxStars));
        }

        if ($type === 'question_slider') {
            $minVal = is_numeric($attrs['min'] ?? null) ? (float) $attrs['min'] : 0.0;
            $maxVal = is_numeric($attrs['max'] ?? null) ? (float) $attrs['max'] : 100.0;
            $question['min'] = $minVal;
            $question['max'] = $maxVal > $minVal ? $maxVal : $minVal + 10.0;
            $question['step'] = is_numeric($attrs['step'] ?? null) && (float) $attrs['step'] > 0 ? (float) $attrs['step'] : 1.0;
            $question['min_label'] = (string) ($attrs['min_label'] ?? '');
            $question['max_label'] = (string) ($attrs['max_label'] ?? '');
        }

        if ($type === 'hidden_field') {
            $urlParam = is_string($attrs['url_param'] ?? null) && trim($attrs['url_param']) !== ''
                ? trim($attrs['url_param'])
                : $variableCode;
            $question['url_param'] = $urlParam;
            $question['default_value'] = (string) ($attrs['default_value'] ?? '');
            $question['required'] = false;
        }

        if ($type === 'question_file') {
            $rawMimes = is_array($attrs['allowed_mimes'] ?? null)
                ? array_values(array_filter($attrs['allowed_mimes'], 'is_string'))
                : ['application/pdf', 'image/png', 'image/jpeg'];
            $question['allowed_mimes'] = $rawMimes;
            $question['max_size_kb'] = is_numeric($attrs['max_size_kb'] ?? null) ? (int) $attrs['max_size_kb'] : 5120;
        }

        return $question;
    }

    /**
     * @return list<array{id: string, label: string, numeric_value: float}>
     */
    private function normalizeOptions(mixed $rawOptions, bool $isLikert): array
    {
        if (! is_array($rawOptions) || count($rawOptions) === 0) {
            if ($isLikert) {
                return [
                    ['id' => Str::uuid()->toString(), 'label' => 'Totalmente en desacuerdo', 'numeric_value' => 1.0],
                    ['id' => Str::uuid()->toString(), 'label' => 'En desacuerdo', 'numeric_value' => 2.0],
                    ['id' => Str::uuid()->toString(), 'label' => 'Neutral', 'numeric_value' => 3.0],
                    ['id' => Str::uuid()->toString(), 'label' => 'De acuerdo', 'numeric_value' => 4.0],
                    ['id' => Str::uuid()->toString(), 'label' => 'Totalmente de acuerdo', 'numeric_value' => 5.0],
                ];
            }

            return [
                ['id' => Str::uuid()->toString(), 'label' => 'Opción 1', 'numeric_value' => 1.0],
                ['id' => Str::uuid()->toString(), 'label' => 'Opción 2', 'numeric_value' => 2.0],
            ];
        }

        $options = [];
        foreach ($rawOptions as $idx => $opt) {
            if (! is_array($opt)) {
                continue;
            }
            $options[] = [
                'id' => is_string($opt['id'] ?? null) && $opt['id'] !== '' ? $opt['id'] : Str::uuid()->toString(),
                'label' => (string) ($opt['label'] ?? 'Opción '.($idx + 1)),
                'numeric_value' => is_numeric($opt['numeric_value'] ?? null) ? (float) $opt['numeric_value'] : (float) ($idx + 1),
            ];
        }

        return $options;
    }

    /**
     * @return list<array{id: string, label: string, numeric_value: float}>
     */
    private function normalizeMatrixColumns(mixed $rawColumns): array
    {
        if (! is_array($rawColumns) || count($rawColumns) === 0) {
            return [
                ['id' => Str::uuid()->toString(), 'label' => 'Nunca', 'numeric_value' => 1.0],
                ['id' => Str::uuid()->toString(), 'label' => 'A veces', 'numeric_value' => 2.0],
                ['id' => Str::uuid()->toString(), 'label' => 'Frecuentemente', 'numeric_value' => 3.0],
                ['id' => Str::uuid()->toString(), 'label' => 'Siempre', 'numeric_value' => 4.0],
            ];
        }

        $columns = [];
        foreach ($rawColumns as $idx => $col) {
            if (! is_array($col)) {
                continue;
            }
            $columns[] = [
                'id' => is_string($col['id'] ?? null) && $col['id'] !== '' ? $col['id'] : Str::uuid()->toString(),
                'label' => (string) ($col['label'] ?? 'Columna '.($idx + 1)),
                'numeric_value' => is_numeric($col['numeric_value'] ?? null) ? (float) $col['numeric_value'] : (float) ($idx + 1),
            ];
        }

        return $columns;
    }

    /**
     * @return list<array{id: string, label: string, variable_code: string, dimension_code: string|null, is_reversed: bool, weight: float}>
     */
    private function normalizeMatrixRows(mixed $rawRows, int $questionSeq): array
    {
        if (! is_array($rawRows) || count($rawRows) === 0) {
            $rawRows = [
                ['label' => 'Ítem 1'],
                ['label' => 'Ítem 2'],
            ];
        }

        $rows = [];
        foreach ($rawRows as $idx => $row) {
            if (! is_array($row)) {
                continue;
            }
            $rawCode = trim((string) ($row['variable_code'] ?? ''));
            $varCode = $rawCode !== '' ? $rawCode : sprintf('M%03d_R%d', $questionSeq, $idx + 1);
            $dimCode = isset($row['dimension_code']) && trim((string) $row['dimension_code']) !== ''
                ? trim((string) $row['dimension_code'])
                : null;

            $rows[] = [
                'id' => is_string($row['id'] ?? null) && $row['id'] !== '' ? $row['id'] : Str::uuid()->toString(),
                'label' => (string) ($row['label'] ?? 'Ítem '.($idx + 1)),
                'variable_code' => $varCode,
                'dimension_code' => $dimCode,
                'is_reversed' => (bool) ($row['is_reversed'] ?? false),
                'weight' => is_numeric($row['weight'] ?? null) ? (float) $row['weight'] : 1.0,
            ];
        }

        return $rows;
    }

    /**
     * @return list<array{code: string, name: string, description: string, aggregation: string}>
     */
    private function normalizeDimensions(mixed $rawDimensions): array
    {
        if (! is_array($rawDimensions)) {
            return [];
        }

        $result = [];
        foreach ($rawDimensions as $dim) {
            if (! is_array($dim)) {
                continue;
            }
            $code = trim((string) ($dim['code'] ?? ''));
            $name = trim((string) ($dim['name'] ?? ''));
            if ($code === '' || $name === '') {
                continue;
            }
            $agg = in_array($dim['aggregation'] ?? 'mean', ['mean', 'sum'], true)
                ? (string) $dim['aggregation']
                : 'mean';

            $result[] = [
                'code' => $code,
                'name' => $name,
                'description' => (string) ($dim['description'] ?? ''),
                'aggregation' => $agg,
            ];
        }

        return $result;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function normalizeLogic(mixed $rawLogic): array
    {
        if (! is_array($rawLogic)) {
            return [];
        }

        $allowedOperators = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'not_in', 'answered', 'empty'];
        $result = [];

        foreach ($rawLogic as $rule) {
            if (! is_array($rule) || ! is_string($rule['target_block_id'] ?? null)) {
                continue;
            }
            $conditions = [];
            foreach (is_array($rule['conditions'] ?? null) ? $rule['conditions'] : [] as $cond) {
                if (! is_array($cond) || ! is_string($cond['variable_code'] ?? null)) {
                    continue;
                }
                $op = in_array($cond['operator'] ?? 'eq', $allowedOperators, true)
                    ? (string) $cond['operator']
                    : 'eq';
                $conditions[] = [
                    'variable_code' => trim($cond['variable_code']),
                    'operator' => $op,
                    'value' => $cond['value'] ?? null,
                ];
            }

            $result[] = [
                'id' => is_string($rule['id'] ?? null) && $rule['id'] !== '' ? $rule['id'] : Str::uuid()->toString(),
                'target_block_id' => $rule['target_block_id'],
                'action' => in_array($rule['action'] ?? 'show', ['show', 'hide'], true) ? $rule['action'] : 'show',
                'match' => in_array($rule['match'] ?? 'all', ['all', 'any'], true) ? $rule['match'] : 'all',
                'conditions' => $conditions,
            ];
        }

        return $result;
    }

    /**
     * @param  array<string, mixed>  $block
     * @return array<string, mixed>
     */
    private function blockToNodeAttrs(array $block): array
    {
        $attrs = $block;
        unset($attrs['type']);

        return $attrs;
    }

    /**
     * @param  array<string, bool>  $seen
     */
    private function ensureUniqueUuid(mixed $candidate, array &$seen): string
    {
        if (is_string($candidate) && Str::isUuid($candidate) && ! isset($seen[$candidate])) {
            $seen[$candidate] = true;

            return $candidate;
        }

        $uuid = Str::uuid()->toString();
        $seen[$uuid] = true;

        return $uuid;
    }

    /**
     * @param  array<string, mixed>  $node
     */
    private function tiptapTextNodeToMarkdown(array $node): string
    {
        $type = (string) ($node['type'] ?? '');
        $inner = $this->extractInlineText($node['content'] ?? []);

        return match ($type) {
            'heading' => str_repeat('#', max(1, min(6, (int) ($node['attrs']['level'] ?? 2)))).' '.$inner,
            'blockquote' => '> '.$inner,
            'bulletList' => $this->extractListMarkdown($node['content'] ?? [], '- '),
            'orderedList' => $this->extractListMarkdown($node['content'] ?? [], '1. '),
            default => $inner,
        };
    }

    private function extractInlineText(mixed $content): string
    {
        if (! is_array($content)) {
            return '';
        }

        $out = '';
        foreach ($content as $child) {
            if (! is_array($child)) {
                continue;
            }
            if (($child['type'] ?? null) === 'text') {
                $text = (string) ($child['text'] ?? '');
                $marks = is_array($child['marks'] ?? null) ? $child['marks'] : [];
                foreach ($marks as $mark) {
                    if (! is_array($mark)) {
                        continue;
                    }
                    $text = match ($mark['type'] ?? '') {
                        'bold' => '**'.$text.'**',
                        'italic' => '*'.$text.'*',
                        'code' => '`'.$text.'`',
                        default => $text,
                    };
                }
                $out .= $text;
            } elseif (isset($child['content'])) {
                $out .= $this->extractInlineText($child['content']);
            }
        }

        return $out;
    }

    private function extractListMarkdown(mixed $items, string $prefix): string
    {
        if (! is_array($items)) {
            return '';
        }

        $lines = [];
        foreach ($items as $item) {
            if (! is_array($item)) {
                continue;
            }
            $text = trim($this->extractInlineText($item['content'] ?? []));
            if ($text !== '') {
                $lines[] = $prefix.$text;
            }
        }

        return implode("\n", $lines);
    }
}
