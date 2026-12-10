<?php

namespace App\Models;

use App\Enums\InstrumentEventType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InstrumentEvent extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'instrument_id',
        'instrument_version_id',
        'session_token',
        'event_type',
        'block_id',
        'created_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'event_type' => InstrumentEventType::class,
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Instrument, $this> */
    public function instrument(): BelongsTo
    {
        return $this->belongsTo(Instrument::class);
    }

    /** @return BelongsTo<InstrumentVersion, $this> */
    public function instrumentVersion(): BelongsTo
    {
        return $this->belongsTo(InstrumentVersion::class);
    }
}
