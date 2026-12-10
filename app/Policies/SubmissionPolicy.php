<?php

namespace App\Policies;

use App\Models\Submission;
use App\Models\User;

class SubmissionPolicy
{
    public function view(User $user, Submission $submission): bool
    {
        return $user->roleInWorkspace($submission->instrument->workspace)?->canViewData() ?? false;
    }

    public function audit(User $user, Submission $submission): bool
    {
        return $user->roleInWorkspace($submission->instrument->workspace)?->canAudit() ?? false;
    }

    public function delete(User $user, Submission $submission): bool
    {
        return $user->roleInWorkspace($submission->instrument->workspace)?->canDesign() ?? false;
    }
}
