<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property string $embedding
 * @property Carbon|null $created_at
 * @property-read SubmissionAnswer $submissionAnswer
 */
class SubmissionAnswerEmbedding extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'instrument_id',
        'submission_answer_id',
        'variable_code',
        'model',
        'embedding',
        'cluster_id',
        'cluster_label',
        'created_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'cluster_id' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Instrument, $this> */
    public function instrument(): BelongsTo
    {
        return $this->belongsTo(Instrument::class);
    }

    /** @return BelongsTo<SubmissionAnswer, $this> */
    public function submissionAnswer(): BelongsTo
    {
        return $this->belongsTo(SubmissionAnswer::class);
    }
}
