<?php

namespace App\Http\Controllers\Account;

use App\Domains\Identity\Services\AddressBookService;
use App\Domains\Orders\Services\OrderService;
use App\Domains\Promotions\DTOs\CouponData;
use App\Domains\Promotions\DTOs\GiftRuleData;
use App\Domains\Promotions\DTOs\LoyaltyTransactionData;
use App\Domains\Promotions\Models\Coupon;
use App\Domains\Promotions\Models\GiftRule;
use App\Domains\Promotions\Models\LoyaltyTransaction;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(
        Request $request,
        OrderService $orderService,
        AddressBookService $addressBook,
    ): Response {
        $user = $request->user();

        $orders = $orderService->listForUser($user)->values()->all();
        $addresses = $addressBook->listForUser($user)->values()->all();
        $loyaltyTransactions = $user->loyaltyTransactions()
            ->orderByDesc('created_at')
            ->limit(20)
            ->get()
            ->map(fn (LoyaltyTransaction $tx) => LoyaltyTransactionData::fromModel($tx))
            ->values()
            ->all();

        $availableCoupons = Coupon::query()
            ->where('is_active', true)
            ->orderBy('min_order_cop')
            ->get()
            ->map(fn (Coupon $c) => CouponData::fromModel($c))
            ->values()
            ->all();

        $giftRules = GiftRule::query()
            ->with('giftVariant.product')
            ->where('is_active', true)
            ->orderBy('min_order_cop')
            ->get()
            ->map(fn (GiftRule $g) => GiftRuleData::fromModel($g))
            ->values()
            ->all();

        return Inertia::render('dashboard', [
            'orders' => $orders,
            'addresses' => $addresses,
            'loyaltyTransactions' => $loyaltyTransactions,
            'availableCoupons' => $availableCoupons,
            'giftRules' => $giftRules,
        ]);
    }
}

