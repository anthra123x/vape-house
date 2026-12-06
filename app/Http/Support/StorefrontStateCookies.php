<?php

namespace App\Http\Support;

use App\Domains\Cart\Services\CartService;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;

final class StorefrontStateCookies
{
    public const HAS_STATE_COOKIE = 'vaprz_has_state';

    public const AGE_HINT_COOKIE = 'vaprz_age_hint';

    private const TTL_MINUTES = 60 * 24 * 30;

    public static function markAuthenticated(Request $request, ?User $user): void
    {
        self::queueHintCookie($request, self::HAS_STATE_COOKIE);

        if ($user?->isAgeVerified()) {
            self::queueHintCookie($request, self::AGE_HINT_COOKIE);
        }
    }

    public static function markCartActive(Request $request): void
    {
        self::queueHintCookie($request, self::HAS_STATE_COOKIE);
    }

    public static function markAgeVerified(Request $request): void
    {
        self::queueHintCookie($request, self::HAS_STATE_COOKIE);
        self::queueHintCookie($request, self::AGE_HINT_COOKIE);
    }

    public static function markAgeBlocked(Request $request): void
    {
        self::queueHintCookie($request, self::HAS_STATE_COOKIE);
        Cookie::queue(Cookie::forget(self::AGE_HINT_COOKIE));
    }

    public static function clearAuthState(Request $request): void
    {
        Cookie::queue(Cookie::forget(CartService::COOKIE_NAME));

        if ($request->cookies->has('vaprz_age_18')) {
            self::queueHintCookie($request, self::HAS_STATE_COOKIE);
            self::queueHintCookie($request, self::AGE_HINT_COOKIE);

            return;
        }

        Cookie::queue(Cookie::forget(self::AGE_HINT_COOKIE));
        Cookie::queue(Cookie::forget(self::HAS_STATE_COOKIE));
    }

    private static function queueHintCookie(Request $request, string $name): void
    {
        Cookie::queue(cookie(
            $name,
            '1',
            self::TTL_MINUTES,
            '/',
            null,
            $request->isSecure(),
            false,
            false,
            'lax'
        ));
    }
}
