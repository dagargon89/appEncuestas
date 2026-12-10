<?php

namespace App\Models;

use App\Enums\InstrumentStatus;
use Database\Factories\InstrumentFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property InstrumentStatus $status
 * @property array<string, mixed> $draft_schema
 * @property array<string, mixed> $theme_config
 * @property array<string, mixed> $settings
 * @property-read Workspace $workspace
 */
class Instrument extends Model
{
    /** @use HasFactory<InstrumentFactory> */
    use HasFactory, HasUuids;

    protected $fillable = [
        'workspace_id',
        'title',
        'slug',
        'description',
        'status',
        'draft_schema',
        'theme_config',
        'settings',
        'active_version_id',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => InstrumentStatus::class,
            'draft_schema' => 'array',
            'theme_config' => 'array',
            'settings' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Workspace, $this>
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /**
     * @return HasMany<InstrumentVersion, $this>
     */
    public function versions(): HasMany
    {
        return $this->hasMany(InstrumentVersion::class);
    }

    /**
     * @return BelongsTo<InstrumentVersion, $this>
     */
    public function activeVersion(): BelongsTo
    {
        return $this->belongsTo(InstrumentVersion::class, 'active_version_id');
    }

    /**
     * @return HasMany<RespondentToken, $this>
     */
    public function respondentTokens(): HasMany
    {
        return $this->hasMany(RespondentToken::class);
    }

    /**
     * @return HasMany<Submission, $this>
     */
    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }

    /**
     * @return HasMany<InstrumentEvent, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(InstrumentEvent::class);
    }

    /**
     * @return HasMany<WebhookEndpoint, $this>
     */
    public function webhookEndpoints(): HasMany
    {
        return $this->hasMany(WebhookEndpoint::class);
    }
}
