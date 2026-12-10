<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Query\Expression;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('respondent_tokens', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(new Expression('gen_random_uuid()'));
            $table->foreignUuid('instrument_id')->constrained('instruments')->cascadeOnDelete();
            $table->string('token_code', 64)->unique();
            $table->string('subject_hash', 128)->nullable();
            $table->string('wave', 50)->nullable();
            $table->jsonb('prefill_data')->default(new Expression("'{}'::jsonb"));
            $table->integer('max_uses')->default(1);
            $table->integer('uses_count')->default(0);
            $table->timestampTz('expires_at')->nullable();
            $table->timestampTz('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('respondent_tokens');
    }
};
