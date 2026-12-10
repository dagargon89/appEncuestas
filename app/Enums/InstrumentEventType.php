<?php

namespace App\Enums;

enum InstrumentEventType: string
{
    case View = 'view';
    case Start = 'start';
    case PageView = 'page_view';
    case BlockDropoff = 'block_dropoff';
    case Complete = 'complete';
}
