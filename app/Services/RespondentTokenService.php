<?php

namespace App\Services;

use App\Models\Instrument;
use App\Models\RespondentToken;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class RespondentTokenService
{
    /**
     * @param  list<string>  $externalSubjects
     * @return Collection<int, RespondentToken>
     */
    public function generateBatch(
        Instrument $instrument,
        int $count,
        ?string $wave = null,
        int $maxUses = 1,
        ?Carbon $expiresAt = null,
        array $externalSubjects = [],
    ): Collection {
        $salt = $this->ensureTokenSalt($instrument);
        $created = collect();

        $subjects = array_values(array_filter(array_map('trim', $externalSubjects), fn (string $s): bool => $s !== ''));
        $total = count($subjects) > 0 ? count($subjects) : max(1, min(500, $count));

        for ($i = 0; $i < $total; $i++) {
            $subjectHash = isset($subjects[$i])
                ? hash('sha256', $salt.'|'.mb_strtolower($subjects[$i]))
                : null;

            $created->push(RespondentToken::create([
                'instrument_id' => $instrument->id,
                'token_code' => Str::upper(Str::random(16)),
                'subject_hash' => $subjectHash,
                'wave' => $wave !== null && trim($wave) !== '' ? trim($wave) : null,
                'prefill_data' => [],
                'max_uses' => max(1, $maxUses),
                'uses_count' => 0,
                'expires_at' => $expiresAt,
                'created_at' => now(),
            ]));
        }

        return $created;
    }

    private function ensureTokenSalt(Instrument $instrument): string
    {
        $settings = $instrument->settings;
        if (is_string($settings['token_salt'] ?? null) && $settings['token_salt'] !== '') {
            return $settings['token_salt'];
        }

        $salt = Str::random(48);
        $settings['token_salt'] = $salt;
        $instrument->update(['settings' => $settings]);

        return $salt;
    }
}
