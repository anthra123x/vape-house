<?php

return [
    'except' => [
        'internal.*',
        'webhooks.*',
        'storage.*',
        'sanctum.*',
        'up',
        'healthz',
        'appearance',
        'password.edit',
        'verification.notice',
        'verification.verify',
    ],

    'groups' => [
        'storefront' => [
            'home',
            'catalog.*',
            'legal.*',
            'age.verify',
            'cart.*',
            'login',
            'register',
            'logout',
            'password.request',
            'password.email',
            'password.reset',
            'password.store',
            'password.confirm',
            'password.update',
            'auth.google.*',
            'verification.send',
            'dashboard',
            'addresses.*',
            'checkout.*',
            'profile.*',
        ],
    ],
];
