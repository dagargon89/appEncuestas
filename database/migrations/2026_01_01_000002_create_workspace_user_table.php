<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspace_user', function (Blueprint $table) {
            $table->foreignUuid('workspace_id')->constrained('workspaces')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('role', 20)->default('editor');
            $table->timestampTz('created_at')->useCurrent();

            $table->primary(['workspace_id', 'user_id']);
        });

        DB::statement("ALTER TABLE workspace_user ADD CONSTRAINT chk_workspace_user_role CHECK (role IN ('owner', 'editor', 'analyst', 'auditor'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_user');
    }
};
