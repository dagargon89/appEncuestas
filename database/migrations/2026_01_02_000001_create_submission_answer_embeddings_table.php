<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement('CREATE EXTENSION IF NOT EXISTS vector');

        Schema::create('submission_answer_embeddings', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignUuid('instrument_id')->constrained('instruments')->cascadeOnDelete();
            $table->foreignId('submission_answer_id')->unique()->constrained('submission_answers')->cascadeOnDelete();
            $table->string('variable_code', 100);
            $table->string('model', 80);
            $table->integer('cluster_id')->nullable();
            $table->string('cluster_label', 160)->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['instrument_id', 'variable_code'], 'idx_answer_embeddings_instrument_var');
        });

        DB::statement('ALTER TABLE submission_answer_embeddings ADD COLUMN embedding vector(768) NOT NULL');
        DB::statement('CREATE INDEX idx_answer_embeddings_hnsw ON submission_answer_embeddings USING hnsw (embedding vector_cosine_ops)');
    }

    public function down(): void
    {
        Schema::dropIfExists('submission_answer_embeddings');
    }
};
