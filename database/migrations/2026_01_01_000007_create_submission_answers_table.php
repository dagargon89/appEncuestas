<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('submission_answers', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignUuid('instrument_id')->constrained('instruments')->cascadeOnDelete();
            $table->foreignUuid('submission_id')->constrained('submissions')->cascadeOnDelete();
            $table->string('variable_code', 100);
            $table->string('dimension_code', 100)->nullable();
            $table->double('numeric_value')->nullable();
            $table->text('text_value')->nullable();
            $table->integer('latency_ms')->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['instrument_id', 'variable_code', 'numeric_value'], 'idx_submission_answers_analytics');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('submission_answers');
    }
};
