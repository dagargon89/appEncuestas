<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('instrument_events', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignUuid('instrument_id')->constrained('instruments')->cascadeOnDelete();
            $table->foreignUuid('instrument_version_id')->constrained('instrument_versions')->cascadeOnDelete();
            $table->string('session_token', 100);
            $table->string('event_type', 30);
            $table->string('block_id', 64)->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['instrument_id', 'event_type', 'created_at'], 'idx_instrument_events_funnel');
        });

        DB::statement("ALTER TABLE instrument_events ADD CONSTRAINT chk_instrument_events_type CHECK (event_type IN ('view', 'start', 'page_view', 'block_dropoff', 'complete'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('instrument_events');
    }
};
