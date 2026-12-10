<?php

namespace App\Models;

use App\Enums\SubmissionStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property SubmissionStatus $status
 * @property array<string, mixed> $answers_raw
 * @property array<string, mixed> $answers_coded
 * @property array<string, mixed> $computed_scores
 * @property array<string, mixed> $telemetry
 * @property Carbon|null $started_at
 * @property Carbon|null $completed_at
 * @property-read Instrument $instrument
 * @property-read InstrumentVersion|null $instrumentVersion
 * @property-read RespondentToken|null $respondentToken
 */
class Submission extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'instrument_id',
        'instrument_version_id',
        'token_id',
        'session_token',
        'status',
        'answers_raw',
        'answers_coded',
        'computed_scores',
        'telemetry',
        'started_at',
        'completed_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => SubmissionStatus::class,
            'answers_raw' => 'array',
            'answers_coded' => 'array',
            'computed_scores' => 'array',
            'telemetry' => 'array',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Instrument, $this>
     */
    public function instrument(): BelongsTo
    {
        return $this->belongsTo(Instrument::class);
    }

    /**
     * @return BelongsTo<InstrumentVersion, $this>
     */
    public function instrumentVersion(): BelongsTo
    {
        return $this->belongsTo(InstrumentVersion::class);
    }

    /**
     * @return BelongsTo<RespondentToken, $this>
     */
    public function respondentToken(): BelongsTo
    {
        return $this->belongsTo(RespondentToken::class, 'token_id');
    }

    /**
     * @return HasMany<SubmissionAnswer, $this>
     */
    public function answers(): HasMany
    {
        return $this->hasMany(SubmissionAnswer::class);
    }

    /**
     * @return HasMany<SubmissionFile, $this>
     */
    public function files(): HasMany
    {
        return $this->hasMany(SubmissionFile::class);
    }
}
