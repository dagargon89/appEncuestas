<?php

namespace App\Policies;

use App\Models\User;
use App\Models\Workspace;

class WorkspacePolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Workspace $workspace): bool
    {
        return $user->roleInWorkspace($workspace) !== null;
    }

    public function create(User $user): bool
    {
        return $user->canCreateWorkspaces();
    }

    public function update(User $user, Workspace $workspace): bool
    {
        return $user->roleInWorkspace($workspace)?->canManageMembers() ?? false;
    }

    public function delete(User $user, Workspace $workspace): bool
    {
        return $user->roleInWorkspace($workspace)?->canManageMembers() ?? false;
    }

    public function manageMembers(User $user, Workspace $workspace): bool
    {
        return $user->roleInWorkspace($workspace)?->canManageMembers() ?? false;
    }

    public function createInstrument(User $user, Workspace $workspace): bool
    {
        return $user->roleInWorkspace($workspace)?->canDesign() ?? false;
    }
}
