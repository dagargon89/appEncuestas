<?php

namespace App\Enums;

enum SubmissionStatus: string
{
    case InProgress = 'in_progress';
    case Completed = 'completed';
    case Abandoned = 'abandoned';

    public function label(): string
    {
        return match ($this) {
            self::InProgress => 'En progreso',
            self::Completed => 'Completada',
            self::Abandoned => 'Abandonada',
        };
    }
}
