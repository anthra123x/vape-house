<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'payments' => [
        'driver' => env('PAYMENTS_DRIVER', 'sandbox'),
        'webhook_secret' => env('PAYMENTS_WEBHOOK_SECRET'),
        'allow_sandbox_confirmation' => env('APP_ENV', 'production') !== 'production'
            && filter_var(
                env('PAYMENTS_ALLOW_SANDBOX_CONFIRMATION', env('APP_ENV', 'production') !== 'production'),
                FILTER_VALIDATE_BOOLEAN
            ),
        'cron_secret' => env('QUEUE_DRAIN_TOKEN'),
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

    'vercel' => [
        'edge_purge_enabled' => filter_var(env('VERCEL_EDGE_PURGE_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
        'token' => env('VERCEL_API_TOKEN'),
        'project_id' => env('VERCEL_PROJECT_ID'),
        'team_id' => env('VERCEL_TEAM_ID'),
    ],

];
