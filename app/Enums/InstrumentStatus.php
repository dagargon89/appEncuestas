<?php

namespace App\Enums;

enum InstrumentStatus: string
{
    case Draft = 'draft';
    case Published = 'published';
    case Archived = 'archived';
}
