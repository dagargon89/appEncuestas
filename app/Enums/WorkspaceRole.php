<?php

namespace App\Enums;

enum WorkspaceRole: string
{
    case Owner = 'owner';
    case Editor = 'editor';
    case Analyst = 'analyst';
    case Auditor = 'auditor';

    public function label(): string
    {
        return match ($this) {
            self::Owner => 'Propietario',
            self::Editor => 'Editor',
            self::Analyst => 'Analista',
            self::Auditor => 'Auditor',
        };
    }

    public function canDesign(): bool
    {
        return match ($this) {
            self::Owner, self::Editor => true,
            self::Analyst, self::Auditor => false,
        };
    }

    public function canManageIntegrations(): bool
    {
        return match ($this) {
            self::Owner, self::Editor => true,
            self::Analyst, self::Auditor => false,
        };
    }

    public function canViewData(): bool
    {
        return true;
    }

    public function canAudit(): bool
    {
        return match ($this) {
            self::Owner, self::Editor, self::Auditor => true,
            self::Analyst => false,
        };
    }

    public function canManageMembers(): bool
    {
        return $this === self::Owner;
    }
}
