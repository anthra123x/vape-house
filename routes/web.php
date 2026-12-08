<?php

use App\Http\Controllers\Account\AddressController;
use App\Http\Controllers\Account\DashboardController;
use App\Http\Controllers\Admin\AdminController;
use App\Http\Controllers\Checkout\CheckoutController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\Internal\QueueDrainController;
use App\Http\Controllers\Storefront\AgeVerificationController;
use App\Http\Controllers\Storefront\CartController;
use App\Http\Controllers\Storefront\CatalogController;
use App\Http\Controllers\Storefront\HomeController;
use App\Http\Controllers\Storefront\LegalController;
use App\Http\Controllers\Storefront\SitemapController;
use App\Http\Controllers\Storefront\StorefrontContextController;
use App\Http\Controllers\Webhooks\PaymentWebhookController;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\OptionalStorefrontSessionMiddleware;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

Route::get('/healthz', HealthController::class)
    ->withoutMiddleware([
        EncryptCookies::class,
        AddQueuedCookiesToResponse::class,
        StartSession::class,
        ShareErrorsFromSession::class,
        ValidateCsrfToken::class,
        VerifyCsrfToken::class,
        HandleInertiaRequests::class,
        AddLinkHeadersForPreloadedAssets::class,
    ])
    ->middleware('throttle:healthz')
    ->name('healthz');

Route::get('/sitemap.xml', SitemapController::class)
    ->withoutMiddleware([
        EncryptCookies::class,
        AddQueuedCookiesToResponse::class,
        StartSession::class,
        ShareErrorsFromSession::class,
        ValidateCsrfToken::class,
        VerifyCsrfToken::class,
        HandleInertiaRequests::class,
        AddLinkHeadersForPreloadedAssets::class,
    ])
    ->middleware('throttle:storefront-read')
    ->name('sitemap');

Route::middleware(OptionalStorefrontSessionMiddleware::class)
    ->withoutMiddleware([
        EncryptCookies::class,
        AddQueuedCookiesToResponse::class,
        StartSession::class,
        ShareErrorsFromSession::class,
        ValidateCsrfToken::class,
        VerifyCsrfToken::class,
    ])
    ->group(function () {
        Route::get('/', HomeController::class)
            ->middleware('throttle:storefront-read')
            ->name('home');

        Route::get('/catalogo', [CatalogController::class, 'index'])
            ->middleware('throttle:storefront-read')
            ->name('catalog.index');
        Route::get('/productos/{slug}', [CatalogController::class, 'show'])
            ->middleware('throttle:storefront-read')
            ->where('slug', '[a-z0-9-]+')
            ->name('catalog.show');

        Route::get('/terminos', [LegalController::class, 'terms'])
            ->middleware('throttle:storefront-read')
            ->name('legal.terms');
        Route::get('/privacidad', [LegalController::class, 'privacy'])
            ->middleware('throttle:storefront-read')
            ->name('legal.privacy');
        Route::get('/retracto', [LegalController::class, 'retract'])
            ->middleware('throttle:storefront-read')
            ->name('legal.retract');
    });

Route::get('/storefront/csrf', [StorefrontContextController::class, 'csrf'])
    ->withoutMiddleware([HandleInertiaRequests::class, AddLinkHeadersForPreloadedAssets::class])
    ->middleware('throttle:storefront-read')
    ->name('storefront.csrf');

Route::get('/storefront/context', [StorefrontContextController::class, 'context'])
    ->withoutMiddleware([HandleInertiaRequests::class, AddLinkHeadersForPreloadedAssets::class])
    ->middleware('throttle:storefront-read')
    ->name('storefront.context');

Route::post('/verificacion-edad', [AgeVerificationController::class, 'store'])
    ->middleware('throttle:age-verify')
    ->name('age.verify');

Route::prefix('carrito')->name('cart.')->group(function () {
    Route::post('/agregar', [CartController::class, 'add'])
        ->middleware('throttle:cart-write')
        ->name('add');
    Route::patch('/items/{cartItem}', [CartController::class, 'update'])
        ->middleware('throttle:cart-write')
        ->name('update');
    Route::delete('/items/{cartItem}', [CartController::class, 'remove'])
        ->middleware('throttle:cart-write')
        ->name('remove');
    Route::post('/cupon', [CartController::class, 'applyCoupon'])
        ->middleware('throttle:coupon-apply')
        ->name('coupon.apply');
    Route::delete('/cupon', [CartController::class, 'removeCoupon'])
        ->middleware('throttle:cart-write')
        ->name('coupon.remove');
});

Route::middleware(['auth'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->middleware('throttle:account-read')
        ->name('dashboard');

    Route::post('/cuenta/direcciones', [AddressController::class, 'store'])
        ->middleware('throttle:cart-write')
        ->name('addresses.store');
    Route::patch('/cuenta/direcciones/{address}/principal', [AddressController::class, 'setDefault'])
        ->middleware('throttle:cart-write')
        ->name('addresses.default');
    Route::delete('/cuenta/direcciones/{address}', [AddressController::class, 'destroy'])
        ->middleware('throttle:cart-write')
        ->name('addresses.destroy');

    Route::get('/checkout', [CheckoutController::class, 'index'])
        ->middleware('throttle:account-read')
        ->name('checkout.index');
    Route::post('/checkout', [CheckoutController::class, 'store'])
        ->middleware('throttle:checkout')
        ->name('checkout.store');
    Route::get('/checkout/ordenes/{order}', [CheckoutController::class, 'showOrder'])
        ->middleware('throttle:account-read')
        ->name('checkout.order');
    Route::post('/checkout/ordenes/{order}/confirmar-pago', [CheckoutController::class, 'confirmSimulatedPayment'])
        ->middleware('throttle:checkout')
        ->name('checkout.confirm-payment');
});

Route::middleware(['auth', 'admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', [AdminController::class, 'index'])->name('index');
    Route::patch('/ordenes/{order}/estado', [AdminController::class, 'updateOrderStatus'])
        ->name('orders.status');
    Route::patch('/inventario/{variant}', [AdminController::class, 'adjustStock'])
        ->name('inventory.adjust');

    Route::post('/envios', [AdminController::class, 'storeShippingRate'])->name('shipping.store');
    Route::patch('/envios/{shippingRate}', [AdminController::class, 'updateShippingRate'])
        ->name('shipping.update');

    Route::post('/cupones', [AdminController::class, 'storeCoupon'])->name('coupons.store');
    Route::patch('/cupones/{coupon}/toggle', [AdminController::class, 'toggleCoupon'])
        ->name('coupons.toggle');

    Route::post('/regalos', [AdminController::class, 'storeGiftRule'])->name('gifts.store');
    Route::patch('/regalos/{giftRule}/toggle', [AdminController::class, 'toggleGiftRule'])
        ->name('gifts.toggle');

    Route::post('/productos', [AdminController::class, 'storeProduct'])->name('products.store');
    Route::patch('/productos/{product}/galeria', [AdminController::class, 'updateProductGallery'])
        ->name('products.gallery');
});

Route::post('/webhooks/pagos', [PaymentWebhookController::class, 'handle'])
    ->middleware('throttle:webhooks')
    ->name('webhooks.payments');

Route::post('/internal/queue/drain', QueueDrainController::class)
    ->withoutMiddleware([
        EncryptCookies::class,
        AddQueuedCookiesToResponse::class,
        StartSession::class,
        ShareErrorsFromSession::class,
        ValidateCsrfToken::class,
        VerifyCsrfToken::class,
        HandleInertiaRequests::class,
        AddLinkHeadersForPreloadedAssets::class,
    ])
    ->middleware('throttle:webhooks')
    ->name('internal.queue.drain');

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
