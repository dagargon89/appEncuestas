<?php

namespace App\Http\Controllers\Public;

use App\Contracts\LlmClientInterface;
use App\Enums\SubmissionStatus;
use App\Http\Controllers\Controller;
use App\Models\Submission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdaptiveFollowUpController extends Controller
{
    public function __construct(
        private readonly LlmClientInterface $llm,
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

        /** @var array{block_id: string, answer_text: string} $validated */
        $validated = $request->validate([
            'block_id' => ['required', 'string', 'max:64'],
            'answer_text' => ['required', 'string', 'min:10', 'max:5000'],
        ]);

        $block = $this->findBlock($submission->instrumentVersion->schema_snapshot['blocks'] ?? [], $validated['block_id']);
        if (! $block) {
            return response()->json(['message' => 'Bloque no encontrado.'], 404);
        }

        $telemetry = $submission->telemetry;
        /** @var array<string, string> $existingFollowups */
        $existingFollowups = is_array($telemetry['ai_followups'] ?? null) ? $telemetry['ai_followups'] : [];

        if (isset($existingFollowups[$validated['block_id']])) {
            return response()->json([
                'followup_question' => $existingFollowups[$validated['block_id']],
                'followup_variable_code' => ((string) ($block['variable_code'] ?? 'Q')).'_FOLLOWUP',
                'cached' => true,
            ]);
        }

        $question = $this->llm->generateFollowUp(
            questionLabel: (string) ($block['label'] ?? ''),
            answerText: $validated['answer_text'],
            context: ['variable_code' => $block['variable_code'] ?? ''],
        );

        if ($question === null) {
            return response()->json(['followup_question' => null]);
        }

        $existingFollowups[$validated['block_id']] = $question;
        $telemetry['ai_followups'] = $existingFollowups;
        $submission->update(['telemetry' => $telemetry]);

        return response()->json([
            'followup_question' => $question,
            'followup_variable_code' => ((string) ($block['variable_code'] ?? 'Q')).'_FOLLOWUP',
            'cached' => false,
        ], 201);
    }

    /**
     * @param  array<int, mixed>  $blocks
     * @return array<string, mixed>|null
     */
    private function findBlock(array $blocks, string $blockId): ?array
    {
        foreach ($blocks as $block) {
            if (! is_array($block)) {
                continue;
            }
            if (($block['type'] ?? null) === 'group' && is_array($block['children'] ?? null)) {
                $found = $this->findBlock($block['children'], $blockId);
                if ($found !== null) {
                    return $found;
                }
            }
            if (($block['block_id'] ?? null) === $blockId) {
                return $block;
            }
        }

        return null;
    }
}
