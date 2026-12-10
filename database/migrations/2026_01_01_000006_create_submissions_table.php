<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Query\Expression;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('submissions', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(new Expression('gen_random_uuid()'));
            $table->foreignUuid('instrument_id')->constrained('instruments')->cascadeOnDelete();
            $table->foreignUuid('instrument_version_id')->constrained('instrument_versions')->restrictOnDelete();
            $table->foreignUuid('token_id')->nullable()->constrained('respondent_tokens')->nullOnDelete();
            $table->string('session_token', 100)->unique();
            $table->string('status', 20)->default('in_progress');
            $table->jsonb('answers_raw')->default(new Expression("'{}'::jsonb"));
            $table->jsonb('answers_coded')->default(new Expression("'{}'::jsonb"));
            $table->jsonb('computed_scores')->default(new Expression("'{}'::jsonb"));
            $table->jsonb('telemetry')->default(
                new Expression('\'{"total_duration_ms":0,"block_latencies_ms":{},"quality_flags":[]}\'::jsonb')
            );
            $table->timestampTz('started_at')->useCurrent();
            $table->timestampTz('completed_at')->nullable();

            $table->index(['instrument_id', 'status'], 'idx_submissions_instrument_status');
        });

        DB::statement("ALTER TABLE submissions ADD CONSTRAINT chk_submissions_status CHECK (status IN ('in_progress', 'completed', 'abandoned'))");
        DB::statement('CREATE INDEX idx_submissions_answers_coded ON submissions USING GIN (answers_coded)');
    }

    public function down(): void
    {
        Schema::dropIfExists('submissions');
    }
};
