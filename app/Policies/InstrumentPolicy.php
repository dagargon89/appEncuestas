<?php

namespace App\Policies;

use App\Models\Instrument;
use App\Models\User;
use App\Models\Workspace;

class InstrumentPolicy
{
    public function view(User $user, Instrument $instrument): bool
    {
        return $user->roleInWorkspace($instrument->workspace)?->canViewData() ?? false;
    }

    public function create(User $user, Workspace $workspace): bool
    {
        return $user->roleInWorkspace($workspace)?->canDesign() ?? false;
    }

    public function update(User $user, Instrument $instrument): bool
    {
        return $user->roleInWorkspace($instrument->workspace)?->canDesign() ?? false;
    }

    public function publish(User $user, Instrument $instrument): bool
    {
        return $user->roleInWorkspace($instrument->workspace)?->canDesign() ?? false;
    }

    public function delete(User $user, Instrument $instrument): bool
    {
        return $user->roleInWorkspace($instrument->workspace)?->canDesign() ?? false;
    }

    public function manageIntegrations(User $user, Instrument $instrument): bool
    {
        return $user->roleInWorkspace($instrument->workspace)?->canManageIntegrations() ?? false;
    }

    public function exportData(User $user, Instrument $instrument): bool
    {
        return $user->roleInWorkspace($instrument->workspace)?->canViewData() ?? false;
    }

    public function audit(User $user, Instrument $instrument): bool
    {
        return $user->roleInWorkspace($instrument->workspace)?->canAudit() ?? false;
    }
}
