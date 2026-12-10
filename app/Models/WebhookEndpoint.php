<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property array<int, string> $events
 * @property bool $is_active
 * @property Carbon|null $created_at
 */
class WebhookEndpoint extends Model
{
    use HasUuids;

    public $timestamps = false;

    protected $fillable = [
        'instrument_id',
        'url',
        'secret_key',
        'events',
        'is_active',
        'created_at',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'secret_key',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'secret_key' => 'encrypted',
            'events' => 'array',
            'is_active' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Instrument, $this> */
    public function instrument(): BelongsTo
    {
        return $this->belongsTo(Instrument::class);
    }

    /** @return HasMany<WebhookDelivery, $this> */
    public function deliveries(): HasMany
    {
        return $this->hasMany(WebhookDelivery::class);
    }
}
