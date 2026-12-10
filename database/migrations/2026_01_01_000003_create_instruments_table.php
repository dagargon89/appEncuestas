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
        Schema::create('instruments', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(new Expression('gen_random_uuid()'));
            $table->foreignUuid('workspace_id')->constrained('workspaces')->cascadeOnDelete();
            $table->string('title', 255);
            $table->string('slug', 260)->unique();
            $table->text('description')->nullable();
            $table->string('status', 20)->default('draft');
            $table->jsonb('draft_schema')->default(
                new Expression('\'{"schema_version":"1.0","meta":{},"dimensions":[],"variables":[],"blocks":[],"logic":[]}\'::jsonb')
            );
            $table->jsonb('theme_config')->default(new Expression("'{}'::jsonb"));
            $table->jsonb('settings')->default(
                new Expression('\'{"allow_partial_save":true,"clear_value_on_hide":true,"require_token":false}\'::jsonb')
            );
            $table->uuid('active_version_id')->nullable();
            $table->timestampsTz();
        });

        DB::statement("ALTER TABLE instruments ADD CONSTRAINT chk_instruments_status CHECK (status IN ('draft', 'published', 'archived'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('instruments');
    }
};
