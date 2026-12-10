<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * @property array<string, mixed> $schema_snapshot
 * @property array<string, mixed> $codebook_snapshot
 * @property Carbon|null $published_at
 */
class InstrumentVersion extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'instrument_id',
        'version_number',
        'schema_snapshot',
        'codebook_snapshot',
        'published_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'version_number' => 'integer',
            'schema_snapshot' => 'array',
            'codebook_snapshot' => 'array',
            'published_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(function (): never {
            throw new LogicException('InstrumentVersion records are immutable and cannot be updated.');
        });

        static::deleting(function (): never {
            throw new LogicException('InstrumentVersion records are immutable and cannot be deleted.');
        });
    }

    /** @return BelongsTo<Instrument, $this> */
    public function instrument(): BelongsTo
    {
        return $this->belongsTo(Instrument::class);
    }

    /** @return HasMany<Submission, $this> */
    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }
}
