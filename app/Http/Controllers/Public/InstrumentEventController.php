<?php

namespace App\Http\Controllers\Public;

use App\Enums\InstrumentEventType;
use App\Enums\InstrumentStatus;
use App\Http\Controllers\Controller;
use App\Models\Instrument;
use App\Models\InstrumentEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class InstrumentEventController extends Controller
{
    public function store(Request $request, string $slug): JsonResponse
    {
        $instrument = Instrument::where('slug', $slug)
            ->where('status', InstrumentStatus::Published->value)
            ->first();

        if (! $instrument || ! $instrument->active_version_id) {
            return response()->json(['message' => 'Instrumento no encontrado.'], 404);
        }

        // navigator.sendBeacon puede enviar JSON con Content-Type text/plain
        $input = $request->all();
        if (count($input) === 0 && $request->getContent() !== '') {
            $decoded = json_decode($request->getContent(), true);
            if (is_array($decoded)) {
                $request->merge($decoded);
            }
        }

        /** @var array{session_token: string, event_type: string, block_id?: string|null} $validated */
        $validated = $request->validate([
            'session_token' => ['required', 'string', 'max:100'],
            'event_type' => ['required', Rule::enum(InstrumentEventType::class)],
            'block_id' => ['nullable', 'string', 'max:64'],
        ]);

        InstrumentEvent::create([
            'instrument_id' => $instrument->id,
            'instrument_version_id' => $instrument->active_version_id,
            'session_token' => $validated['session_token'],
            'event_type' => $validated['event_type'],
            'block_id' => $validated['block_id'] ?? null,
            'created_at' => now(),
        ]);

        return response()->json(['recorded' => true], 201);
    }
}
