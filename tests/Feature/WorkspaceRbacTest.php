<?php

use App\Enums\WorkspaceRole;
use App\Models\Instrument;
use App\Models\InstrumentVersion;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\Gate;

function createWorkspaceWithRole(User $user, WorkspaceRole $role): Workspace
{
    $workspace = Workspace::factory()->create();
    $workspace->users()->attach($user->id, ['role' => $role->value]);

    return $workspace;
}

it('CP-01: bloquea con 403 cuando un analyst intenta editar un instrumento del workspace', function () {
    $owner = User::factory()->create();
    $editor = User::factory()->create();
    $analyst = User::factory()->create();
    $auditor = User::factory()->create();
    $outsider = User::factory()->create();

    $workspace = createWorkspaceWithRole($owner, WorkspaceRole::Owner);
    $workspace->users()->attach($editor->id, ['role' => WorkspaceRole::Editor->value]);
    $workspace->users()->attach($analyst->id, ['role' => WorkspaceRole::Analyst->value]);
    $workspace->users()->attach($auditor->id, ['role' => WorkspaceRole::Auditor->value]);

    $instrument = Instrument::factory()->for($workspace)->create([
        'title' => 'Escala Original',
    ]);

    // Analyst -> 403 Forbidden
    $this->actingAs($analyst)
        ->patch(route('instruments.update', $instrument), ['title' => 'Editado por Analyst'])
        ->assertForbidden();

    // Auditor -> 403 Forbidden
    $this->actingAs($auditor)
        ->patch(route('instruments.update', $instrument), ['title' => 'Editado por Auditor'])
        ->assertForbidden();

    // Usuario ajeno -> 403 Forbidden
    $this->actingAs($outsider)
        ->patch(route('instruments.update', $instrument), ['title' => 'Editado por Outsider'])
        ->assertForbidden();

    expect($instrument->fresh()->title)->toBe('Escala Original');

    // Editor -> permitido
    $this->actingAs($editor)
        ->patch(route('instruments.update', $instrument), ['title' => 'Editado por Editor'])
        ->assertRedirect();

    expect($instrument->fresh()->title)->toBe('Editado por Editor');

    // Owner -> permitido
    $this->actingAs($owner)
        ->patch(route('instruments.update', $instrument), ['title' => 'Editado por Owner'])
        ->assertRedirect();

    expect($instrument->fresh()->title)->toBe('Editado por Owner');
});

it('cumple la matriz RBAC completa para los 4 roles del workspace', function (
    WorkspaceRole $role,
    bool $canDesign,
    bool $canManageIntegrations,
    bool $canViewData,
    bool $canAudit,
    bool $canManageMembers,
) {
    $user = User::factory()->create();
    $workspace = createWorkspaceWithRole($user, $role);
    $instrument = Instrument::factory()->for($workspace)->create();

    expect(Gate::forUser($user)->allows('update', $instrument))->toBe($canDesign)
        ->and(Gate::forUser($user)->allows('publish', $instrument))->toBe($canDesign)
        ->and(Gate::forUser($user)->allows('manageIntegrations', $instrument))->toBe($canManageIntegrations)
        ->and(Gate::forUser($user)->allows('exportData', $instrument))->toBe($canViewData)
        ->and(Gate::forUser($user)->allows('view', $instrument))->toBe($canViewData)
        ->and(Gate::forUser($user)->allows('audit', $instrument))->toBe($canAudit)
        ->and(Gate::forUser($user)->allows('manageMembers', $workspace))->toBe($canManageMembers);
})->with([
    'owner' => [WorkspaceRole::Owner, true, true, true, true, true],
    'editor' => [WorkspaceRole::Editor, true, true, true, true, false],
    'analyst' => [WorkspaceRole::Analyst, false, false, true, false, false],
    'auditor' => [WorkspaceRole::Auditor, false, false, true, true, false],
]);

it('permite crear un workspace y asigna automáticamente al creador como owner', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)
        ->post(route('workspaces.store'), ['name' => 'Laboratorio Clínico']);

    $workspace = Workspace::where('name', 'Laboratorio Clínico')->firstOrFail();

    $response->assertRedirect(route('workspaces.show', $workspace));
    expect($user->roleInWorkspace($workspace))->toBe(WorkspaceRole::Owner);
});

it('solo permite al owner gestionar miembros y protege al último owner', function () {
    $owner = User::factory()->create();
    $editor = User::factory()->create();
    $newUser = User::factory()->create();

    $workspace = createWorkspaceWithRole($owner, WorkspaceRole::Owner);
    $workspace->users()->attach($editor->id, ['role' => WorkspaceRole::Editor->value]);

    // Editor no puede añadir miembros
    $this->actingAs($editor)
        ->post(route('workspaces.members.store', $workspace), [
            'email' => $newUser->email,
            'role' => WorkspaceRole::Analyst->value,
        ])
        ->assertForbidden();

    // Owner sí puede añadir miembros
    $this->actingAs($owner)
        ->post(route('workspaces.members.store', $workspace), [
            'email' => $newUser->email,
            'role' => WorkspaceRole::Analyst->value,
        ])
        ->assertRedirect();

    expect($newUser->roleInWorkspace($workspace))->toBe(WorkspaceRole::Analyst);

    // No se puede degradar ni eliminar al último owner
    $this->actingAs($owner)
        ->patch(route('workspaces.members.update', [$workspace, $owner]), [
            'role' => WorkspaceRole::Editor->value,
        ])
        ->assertSessionHasErrors('role');

    $this->actingAs($owner)
        ->delete(route('workspaces.members.destroy', [$workspace, $owner]))
        ->assertSessionHasErrors('member');
});

it('mantiene inmutables los registros de instrument_versions', function () {
    $instrument = Instrument::factory()->create();

    $version = InstrumentVersion::create([
        'instrument_id' => $instrument->id,
        'version_number' => 1,
        'schema_snapshot' => ['schema_version' => '1.0', 'blocks' => []],
        'codebook_snapshot' => ['variables' => []],
    ]);

    expect(fn () => $version->update(['version_number' => 2]))
        ->toThrow(LogicException::class);

    expect(fn () => $version->delete())
        ->toThrow(LogicException::class);
});
