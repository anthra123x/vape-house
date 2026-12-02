<?php

namespace App\Http\Controllers\Account;

use App\Domains\Identity\Services\AddressBookService;
use App\Domains\Orders\Services\OrderService;
use App\Domains\Promotions\Services\PromotionEngineService;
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
        PromotionEngineService $promotionEngine,
    ): Response {
        $user = $request->user();

        return Inertia::render('dashboard', [
            'orders' => $orderService->listForUser($user)->values()->all(),
            'addresses' => $addressBook->listForUser($user)->values()->all(),
            'loyaltyTransactions' => $promotionEngine->listLoyaltyTransactionsForUser($user),
            'availableCoupons' => $promotionEngine->listAvailableCoupons(),
            'giftRules' => $promotionEngine->listAllActiveGiftRules(),
        ]);
    }
}
