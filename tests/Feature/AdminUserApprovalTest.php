<?php

namespace Tests\Feature;

use App\Enums\AccountStatus;
use App\Enums\SystemRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminUserApprovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_pending_and_suspended_users_are_redirected_to_account_pending_screen(): void
    {
        $pending = User::factory()->pending()->create();
        $suspended = User::factory()->suspended()->create();

        $this->actingAs($pending)
            ->get('/dashboard')
            ->assertRedirect(route('account.pending'));

        $this->actingAs($pending)
            ->get('/workspaces')
            ->assertRedirect(route('account.pending'));

        $this->actingAs($pending)
            ->get('/cuenta-pendiente')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('auth/account-pending', false)
                ->where('status', 'pending')
            );

        $this->actingAs($suspended)
            ->get('/dashboard')
            ->assertRedirect(route('account.pending'));
    }

    public function test_non_admin_users_cannot_access_admin_users_panel(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->get('/admin/users')
            ->assertForbidden();

        $this->actingAs($user)
            ->post('/admin/users', [
                'name' => 'Nuevo',
                'email' => 'nuevo@example.com',
                'password' => 'password123',
                'system_role' => 'user',
            ])
            ->assertForbidden();
    }

    public function test_admin_can_approve_users_and_control_workspace_creation_permission(): void
    {
        $admin = User::factory()->admin()->create();
        $pending = User::factory()->pending()->create();

        $this->actingAs($admin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('alerts.pending_users_count', 1)
            );

        $this->actingAs($admin)
            ->patch(route('admin.users.update', $pending), [
                'account_status' => AccountStatus::Approved->value,
                'can_create_workspaces' => false,
            ])
            ->assertRedirect();

        $pending->refresh();
        $this->assertTrue($pending->isApproved());
        $this->assertFalse($pending->canCreateWorkspaces());
        $this->assertSame($admin->id, $pending->approved_by);

        $this->actingAs($pending)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('alerts.pending_users_count', 0)
            );

        $this->actingAs($pending)
            ->post('/workspaces', ['name' => 'Espacio no permitido'])
            ->assertForbidden();

        $this->actingAs($admin)
            ->patch(route('admin.users.update', $pending), [
                'can_create_workspaces' => true,
            ])
            ->assertRedirect();

        $this->actingAs($pending->fresh())
            ->post('/workspaces', ['name' => 'Espacio permitido'])
            ->assertRedirect();
    }

    public function test_admin_can_create_internal_approved_user_and_last_admin_is_protected(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->patch(route('admin.users.update', $admin), [
                'system_role' => SystemRole::User->value,
            ])
            ->assertSessionHasErrors('user');

        $this->actingAs($admin)
            ->patch(route('admin.users.update', $admin), [
                'account_status' => AccountStatus::Suspended->value,
            ])
            ->assertSessionHasErrors('user');

        $this->actingAs($admin)
            ->post(route('admin.users.store'), [
                'name' => 'Colaborador Interno',
                'email' => 'interno@scalegrid.tech',
                'password' => 'password123',
                'system_role' => SystemRole::User->value,
                'can_create_workspaces' => true,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('users', [
            'email' => 'interno@scalegrid.tech',
            'system_role' => 'user',
            'account_status' => 'approved',
            'can_create_workspaces' => true,
            'approved_by' => $admin->id,
        ]);
    }
}
