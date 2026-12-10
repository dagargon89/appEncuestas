<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Query\Expression;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('instrument_versions', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(new Expression('gen_random_uuid()'));
            $table->foreignUuid('instrument_id')->constrained('instruments')->cascadeOnDelete();
            $table->integer('version_number');
            $table->jsonb('schema_snapshot');
            $table->jsonb('codebook_snapshot');
            $table->timestampTz('published_at')->useCurrent();

            $table->unique(['instrument_id', 'version_number']);
        });

        Schema::table('instruments', function (Blueprint $table) {
            $table->foreign('active_version_id')
                ->references('id')
                ->on('instrument_versions')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('instruments', function (Blueprint $table) {
            $table->dropForeign(['active_version_id']);
        });

        Schema::dropIfExists('instrument_versions');
    }
};
