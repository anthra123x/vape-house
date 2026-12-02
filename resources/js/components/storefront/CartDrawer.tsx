import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { BrushButton, BrushLink } from '@/components/urban/UrbanPrimitives';
import { formatCop } from '@/lib/money';
import { SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { Gift, Minus, Plus, Sparkles, Tag, Trash2, X } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface CartDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function CartDrawer({ open, onOpenChange }: CartDrawerProps) {
    const { cart, auth, errors } = usePage<SharedData>().props;
    const [couponCode, setCouponCode] = useState('');
    const [busyItemId, setBusyItemId] = useState<number | null>(null);
    const [applyingCoupon, setApplyingCoupon] = useState(false);

    const afterDiscount = Math.max(0, cart.subtotalCop - cart.discountCop);

    const handleUpdateQty = (itemId: number, nextQty: number) => {
        setBusyItemId(itemId);
        router.patch(
            route('cart.update', itemId),
            { quantity: nextQty },
            {
                preserveScroll: true,
                onFinish: () => setBusyItemId(null),
            },
        );
    };

    const handleRemoveItem = (itemId: number) => {
        setBusyItemId(itemId);
        router.delete(route('cart.remove', itemId), {
            preserveScroll: true,
            onFinish: () => setBusyItemId(null),
        });
    };

    const handleApplyCoupon = (e: FormEvent) => {
        e.preventDefault();
        if (!couponCode.trim()) return;
        setApplyingCoupon(true);
        router.post(
            route('cart.coupon.apply'),
            { code: couponCode.trim() },
            {
                preserveScroll: true,
                onSuccess: () => setCouponCode(''),
                onFinish: () => setApplyingCoupon(false),
            },
        );
    };

    const handleRemoveCoupon = () => {
        router.delete(route('cart.coupon.remove'), { preserveScroll: true });
    };

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="flex w-full flex-col border-l-2 border-[#0D0D0C] bg-[#EAE8E0] p-0 text-[#111110] sm:max-w-md">
                <SheetHeader className="border-b-2 border-[#0D0D0C] bg-[#0D0D0C] px-6 py-5 text-left text-[#EAE8E0]">
                    <div className="flex items-center justify-between pr-8">
                        <SheetTitle className="font-display text-2xl tracking-wide text-[#EAE8E0] uppercase">
                            TU BOLSA <span className="text-[#C8DF2D]">({cart.itemsCount})</span>
                        </SheetTitle>
                    </div>
                    <SheetDescription className="text-xs text-[#A6A49B]">
                        Precios en pesos colombianos · regalos y puntos se activan con tu cuenta.
                    </SheetDescription>
                </SheetHeader>

                {/* Progress toward gift */}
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

                {/* Items */}
                <div className="flex-1 overflow-y-auto px-6 py-4">
                    {cart.items.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                            <p className="font-display text-3xl uppercase">TU BOLSA ESTÁ VACÍA</p>
                            <p className="mt-2 max-w-xs text-sm text-[#57564F]">
                                Explora desechables, pods o sales para empezar a acumular puntos y regalos.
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
                                <div key={item.id} className="flex gap-3 border border-[#0D0D0C]/20 bg-[#F4F2EA] p-3">
                                    <img
                                        src={item.imagePath}
                                        alt={item.productName}
                                        className="h-20 w-20 shrink-0 border border-[#0D0D0C] object-cover grayscale"
                                    />
                                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <Link
                                                    href={route('catalog.show', item.productSlug)}
                                                    onClick={() => onOpenChange(false)}
                                                    className="truncate text-sm font-bold text-[#111110] hover:underline"
                                                >
                                                    {item.productName}
                                                </Link>
                                                <button
                                                    type="button"
                                                    disabled={busyItemId === item.id}
                                                    onClick={() => handleRemoveItem(item.id)}
                                                    aria-label={`Quitar ${item.productName}`}
                                                    className="cursor-pointer text-[#57564F] hover:text-[#B91C1C]"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                            <p className="text-xs text-[#57564F]">
                                                {item.flavor} · {item.nicotineMg}mg
                                            </p>
                                        </div>

                                        <div className="mt-2 flex items-center justify-between">
                                            <div className="inline-flex items-center border border-[#0D0D0C] bg-[#EAE8E0]">
                                                <button
                                                    type="button"
                                                    disabled={busyItemId === item.id}
                                                    onClick={() => handleUpdateQty(item.id, item.quantity - 1)}
                                                    className="cursor-pointer px-2 py-1 hover:bg-[#DFDDD3]"
                                                    aria-label="Disminuir cantidad"
                                                >
                                                    <Minus className="h-3 w-3" />
                                                </button>
                                                <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                                                <button
                                                    type="button"
                                                    disabled={busyItemId === item.id || item.quantity >= item.availableStock}
                                                    onClick={() => handleUpdateQty(item.id, item.quantity + 1)}
                                                    className="cursor-pointer px-2 py-1 hover:bg-[#DFDDD3] disabled:opacity-40"
                                                    aria-label="Aumentar cantidad"
                                                >
                                                    <Plus className="h-3 w-3" />
                                                </button>
                                            </div>
                                            <span className="text-sm font-bold">{formatCop(item.lineTotalCop, false)}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer summary */}
                {cart.items.length > 0 && (
                    <div className="border-t-2 border-[#0D0D0C] bg-[#DFDDD3] px-6 py-4">
                        {/* Coupon input */}
                        {cart.appliedCoupon ? (
                            <div className="mb-3 flex items-center justify-between border border-[#0D0D0C] bg-[#0D0D0C] px-3 py-2 text-xs text-[#EAE8E0]">
                                <span className="flex items-center gap-1.5 font-semibold">
                                    <Tag className="h-3.5 w-3.5 text-[#C8DF2D]" />
                                    Cupón <strong>{cart.appliedCoupon.code}</strong>
                                    {cart.appliedCoupon.freeShipping ? ' (Envío gratis)' : ` (-${formatCop(cart.appliedCoupon.discountCop, false)})`}
                                </span>
                                <button
                                    type="button"
                                    onClick={handleRemoveCoupon}
                                    className="cursor-pointer text-[#C8DF2D] hover:text-white"
                                    aria-label="Quitar cupón"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        ) : (
                            <form onSubmit={handleApplyCoupon} className="mb-3">
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={couponCode}
                                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                        placeholder="CUPÓN (EJ: BOGOTA15)"
                                        className="flex-1 border border-[#0D0D0C] bg-[#F4F2EA] px-3 py-1.5 text-xs font-semibold uppercase placeholder:text-[#78756C] focus:outline-hidden"
                                    />
                                    <button
                                        type="submit"
                                        disabled={applyingCoupon}
                                        className="cursor-pointer border border-[#0D0D0C] bg-[#0D0D0C] px-3 py-1.5 text-xs font-bold tracking-wider text-[#C8DF2D] uppercase hover:bg-[#1E1E1B]"
                                    >
                                        APLICAR
                                    </button>
                                </div>
                                {errors?.coupon_code && <p className="mt-1 text-[11px] font-medium text-[#B91C1C]">{errors.coupon_code}</p>}
                            </form>
                        )}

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
                                <span className="flex items-center gap-1">
                                    <Sparkles className="h-3.5 w-3.5" /> Puntos Club VAPRZ
                                </span>
                                <span className="font-bold text-[#111110]">+{cart.estimatedEarnablePoints} pts</span>
                            </div>
                        </div>

                        <div className="mt-3 flex items-baseline justify-between border-t border-[#0D0D0C]/20 pt-3">
                            <span className="text-xs font-bold tracking-wider uppercase">Total estimado</span>
                            <span className="font-display text-2xl text-[#111110]">{formatCop(afterDiscount)}</span>
                        </div>

                        <div className="mt-4">
                            {auth.user ? (
                                <BrushLink href={route('checkout.index')} className="w-full">
                                    IR AL CHECKOUT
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
