<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('system_role', 32)->default('user')->index();
            $table->string('account_status', 32)->default('pending')->index();
            $table->boolean('can_create_workspaces')->default(false);
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
        });

        DB::table('users')->update([
            'account_status' => 'approved',
            'can_create_workspaces' => true,
            'approved_at' => now(),
        ]);

        DB::table('users')
            ->where('email', 'owner@appencuestas.test')
            ->update([
                'system_role' => 'admin',
            ]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('approved_by');
            $table->dropColumn([
                'system_role',
                'account_status',
                'can_create_workspaces',
                'approved_at',
            ]);
        });
    }
};
