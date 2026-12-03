<?php

namespace App\Http\Middleware;

use App\Http\Support\StorefrontInertiaContext;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function __construct(
        private readonly StorefrontInertiaContext $context,
    ) {}

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return array_merge(
            parent::share($request),
            $this->context->buildSharedProps($request),
        );
    }
}
