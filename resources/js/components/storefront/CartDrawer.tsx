import { CartCouponSection } from '@/components/storefront/CartCouponSection';
import { CartItemRow } from '@/components/storefront/CartItemRow';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { BrushButton, BrushLink, VapeCartIcon } from '@/components/urban/UrbanPrimitives';
import { formatCop } from '@/lib/money';
import { ensureCsrfCookie, useStorefrontSession } from '@/lib/storefrontContext';
import { Link, router } from '@inertiajs/react';
import { Gift, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

interface CartDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function CartDrawer({ open, onOpenChange }: CartDrawerProps) {
    const { cart, auth, errors, store } = useStorefrontSession();
    const [busyItemId, setBusyItemId] = useState<number | null>(null);

    const afterDiscount = Math.max(0, cart.subtotalCop - cart.discountCop);

    useEffect(() => {
        if (open) {
            void ensureCsrfCookie();
        }
    }, [open]);

    const handleUpdateQty = async (itemId: number, nextQty: number) => {
        setBusyItemId(itemId);
        await ensureCsrfCookie();
        router.patch(route('cart.update', itemId), { quantity: nextQty }, { preserveScroll: true, onFinish: () => setBusyItemId(null) });
    };

    const handleRemoveItem = async (itemId: number) => {
        setBusyItemId(itemId);
        await ensureCsrfCookie();
        router.delete(route('cart.remove', itemId), {
            preserveScroll: true,
            onFinish: () => setBusyItemId(null),
        });
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="flex w-full flex-col border-l-2 border-[#0D0D0C] bg-[#EAE8E0] p-0 text-[#111110] sm:max-w-md">
                <SheetHeader className="border-b-2 border-[#0D0D0C] bg-[#0D0D0C] px-6 py-5 text-left text-[#EAE8E0]">
                    <div className="flex items-center justify-between pr-8">
                        <SheetTitle className="font-display flex items-center gap-2.5 text-2xl tracking-wide text-[#EAE8E0] uppercase">
                            <VapeCartIcon className="h-5 w-5 text-[#C8DF2D]" />
                            <span>
                                TU PEDIDO <span className="text-[#C8DF2D]">({cart.itemsCount})</span>
                            </span>
                        </SheetTitle>
                    </div>
                    <SheetDescription className="text-xs text-[#A6A49B]">
                        Precios en COP (IVA {cart.taxRatePercent}% incluido) · venta regulada 18+.
                    </SheetDescription>
                </SheetHeader>

                {store.promotionsEnabled && (cart.promotions.unlockedGifts.length > 0 || cart.promotions.nextGift) && (
                    <div className="border-b border-[#C9C6BA] bg-[#DFDDD3] px-6 py-3">
                        {cart.promotions.unlockedGifts.length > 0 && (
                            <div className="mb-2 space-y-1.5">
                                {cart.promotions.unlockedGifts.map((gift) => (
                                    <div
                                        key={gift.id}
                                        className="flex items-center justify-between border border-[#0D0D0C] bg-[#C8DF2D] px-3 py-1.5 text-xs font-bold text-[#0D0D0C]"
                                    >
                                        <span className="flex items-center gap-1.5">
                                            <Gift className="h-3.5 w-3.5" />
                                            {gift.giftLabel}
                                        </span>
                                        <span>$0 COP</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {cart.promotions.nextGift && (
                            <div className="text-xs text-[#2E2E2A]">
                                {cart.promotions.requiresAccountForNextGift ? (
                                    <div className="flex items-center justify-between gap-2">
                                        <span>
                                            Ya superaste el monto para <strong>{cart.promotions.nextGift.giftLabel}</strong>.
                                        </span>
                                        <Link
                                            href={route('register')}
                                            onClick={() => onOpenChange(false)}
                                            className="shrink-0 bg-[#0D0D0C] px-2 py-1 font-bold text-[#C8DF2D] uppercase"
                                        >
                                            Crear cuenta
                                        </Link>
                                    </div>
                                ) : (
                                    <>
                                        <div className="flex items-center justify-between font-medium">
                                            <span>
                                                Te faltan <strong>{formatCop(cart.promotions.missingForNextGiftCop)}</strong> para regalo
                                            </span>
                                            <span className="font-bold">{cart.promotions.nextGift.giftLabel}</span>
                                        </div>
                                        <div className="mt-1.5 h-1.5 w-full overflow-hidden bg-[#C9C6BA]">
                                            <div
                                                className="h-full w-full origin-left bg-[#0D0D0C] transition-transform duration-300 ease-[var(--ease-out)]"
                                                style={{
                                                    transform: `scaleX(${Math.min(
                                                        1,
                                                        Math.max(0, afterDiscount / Math.max(1, cart.promotions.nextGift.minOrderCop)),
                                                    )})`,
                                                }}
                                            />
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                )}

                <div className="flex-1 overflow-y-auto px-6 py-4">
                    {cart.items.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                            <p className="font-display text-3xl uppercase">TU CARRITO ESTÁ VACÍO</p>
                            <p className="mt-2 max-w-xs text-sm text-[#57564F]">
                                Explora desechables, pods o sales con envíos asegurados en Colombia.
                            </p>
                            <div className="mt-5">
                                <BrushLink href={route('catalog.index')} onClick={() => onOpenChange(false)}>
                                    IR AL CATÁLOGO
                                </BrushLink>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {cart.items.map((item) => (
                                <CartItemRow
                                    key={item.id}
                                    item={item}
                                    busy={busyItemId === item.id}
                                    onUpdateQty={handleUpdateQty}
                                    onRemove={handleRemoveItem}
                                    onNavigate={() => onOpenChange(false)}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {cart.items.length > 0 && (
                    <div className="border-t-2 border-[#0D0D0C] bg-[#DFDDD3] px-6 py-4">
                        {store.promotionsEnabled && <CartCouponSection appliedCoupon={cart.appliedCoupon} couponError={errors?.coupon_code} />}

                        <div className="space-y-1 text-xs text-[#43423C]">
                            <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span className="font-semibold text-[#111110]">{formatCop(cart.subtotalCop)}</span>
                            </div>
                            {cart.discountCop > 0 && (
                                <div className="flex justify-between text-[#111110]">
                                    <span>Descuento cupón</span>
                                    <span className="font-bold">-{formatCop(cart.discountCop)}</span>
                                </div>
                            )}
                            <div className="flex justify-between">
                                <span>IVA ({cart.taxRatePercent}%) incluido</span>
                                <span>{formatCop(cart.includedIvaCop)}</span>
                            </div>
                            {store.promotionsEnabled && (
                                <div className="flex justify-between">
                                    <span className="flex items-center gap-1">
                                        <Sparkles className="h-3.5 w-3.5" /> Puntos Club VAPRZ
                                    </span>
                                    <span className="font-bold text-[#111110]">+{cart.estimatedEarnablePoints} pts</span>
                                </div>
                            )}
                        </div>

                        <div className="mt-3 flex items-baseline justify-between border-t border-[#0D0D0C]/20 pt-3">
                            <span className="text-xs font-bold tracking-wider uppercase">Total estimado</span>
                            <span className="font-display text-2xl text-[#111110]">{formatCop(afterDiscount)}</span>
                        </div>

                        <div className="mt-4">
                            {auth.user ? (
                                <BrushLink href={route('checkout.index')} className="w-full">
                                    FINALIZAR COMPRA
                                </BrushLink>
                            ) : (
                                <div className="space-y-2">
                                    <BrushButton
                                        type="button"
                                        onClick={() => {
                                            onOpenChange(false);
                                            router.visit(route('register'));
                                        }}
                                        className="w-full"
                                    >
                                        CREAR CUENTA Y PAGAR
                                    </BrushButton>
                                    <p className="text-center text-[11px] text-[#57564F]">
                                        ¿Ya tienes cuenta?{' '}
                                        <Link
                                            href={route('login')}
                                            onClick={() => onOpenChange(false)}
                                            className="font-bold text-[#111110] underline"
                                        >
                                            Inicia sesión aquí
                                        </Link>
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </SheetContent>
        </Sheet>
    );
}
