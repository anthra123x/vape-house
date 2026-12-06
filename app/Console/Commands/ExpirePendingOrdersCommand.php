<?php

namespace App\Console\Commands;

use App\Domains\Orders\Services\OrderLifecycleService;
use Illuminate\Console\Command;

class ExpirePendingOrdersCommand extends Command
{
    protected $signature = 'orders:expire-pending {--minutes= : Override expiration window in minutes}';

    protected $description = 'Cancel expired pending_payment orders and release reserved stock, coupons, and loyalty points';

    public function handle(OrderLifecycleService $lifecycle): int
    {
        $rawMinutes = $this->option('minutes');
        $minutes = is_numeric($rawMinutes) ? (int) $rawMinutes : null;

        $expired = $lifecycle->expirePendingOrders($minutes);

        $this->info("Expired {$expired} pending payment order(s).");

        return self::SUCCESS;
    }
}
