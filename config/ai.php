<?php

return [
    'driver' => env('AI_DRIVER', 'fake'),
    'api_key' => env('AI_API_KEY', ''),
    'base_url' => env('AI_BASE_URL', ''),
    'model' => env('AI_MODEL', 'gemini-2.0-flash'),
    'embedding_model' => env('AI_EMBEDDING_MODEL', 'text-embedding-004'),
    'embedding_dimensions' => 768,
];
