import { RevealOnce } from '@/components/urban/RevealOnce';
import { BrushLink, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { buildResponsiveImageProps, STUDIO_IMAGE_SIZES, useDecodedImage } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { Gift, ShieldCheck, Sparkles, Tag } from 'lucide-react';

interface HomeBenefitsSplitSectionProps {
    isAuthenticated: boolean;
    promotionsEnabled: boolean;
    activeCoupons: App.Domains.Promotions.DTOs.HomeCouponHighlightData[];
    activeGifts: App.Domains.Promotions.DTOs.HomeGiftHighlightData[];
}

export function HomeBenefitsSplitSection({ isAuthenticated, promotionsEnabled, activeCoupons, activeGifts }: HomeBenefitsSplitSectionProps) {
    const { imgRef: studioRef, ready: studioReady, onLoad: onStudioLoad } = useDecodedImage('/images/collage/about-studio.webp', STUDIO_IMAGE_SIZES);
    const studioResponsiveProps = buildResponsiveImageProps('/images/collage/about-studio.webp', STUDIO_IMAGE_SIZES);
    const { imgRef: handRef, ready: handReady, onLoad: onHandLoad } = useDecodedImage('/images/collage/urban-hand-vape.webp');
    return (
        <section id="beneficios" className="grid lg:grid-cols-2">
            <div className="urban-grain-dark relative flex flex-col justify-between px-6 py-14 text-[#EAE8E0] sm:px-10 lg:px-14">
                <div>
                    <p className="text-xs font-bold tracking-[0.18em] text-[#A6A49B] uppercase">
                        {promotionsEnabled ? '— CLUB VAPRZ' : '— RESPALDO Y CUMPLIMIENTO'}
                    </p>
                    <div className="mt-4 grid gap-6 sm:grid-cols-12 sm:items-center">
                        <div className="sm:col-span-7">
                            <h2 className="text-2xl leading-snug font-medium text-[#F4F2EA] sm:text-3xl">
                                {promotionsEnabled ? (
                                    <>
                                        En nuestra tienda cada compra con cuenta suma{' '}
                                        <span className="inline-block border-b-2 border-[#C8DF2D] text-[#C8DF2D]">
                                            puntos, cupones y regalos reales.
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        Productos 100% originales con{' '}
                                        <span className="inline-block border-b-2 border-[#C8DF2D] text-[#C8DF2D]">
                                            trazabilidad, IVA incluido y entrega 18+.
                                        </span>
                                    </>
                                )}
                            </h2>
                            <p className="mt-4 text-xs leading-relaxed text-[#A6A49B]">
                                {promotionsEnabled
                                    ? 'Cada $1.000 COP te da 1 punto redimible en tu siguiente pedido. Además, al superar los montos activos desbloqueas repuestos y vapers gratis automáticamente en tu carrito.'
                                    : 'Despachos asegurados en toda Colombia con validación de documento de identidad al entregar.'}
                            </p>
                        </div>

                        <RevealOnce readyWhen={studioReady} className="anim-reveal-clip relative sm:col-span-5">
                            <div className="relative rotate-3 border-2 border-[#EAE8E0]/20 bg-[#181816] p-1.5 shadow-xl">
                                <TapeStrip className="absolute -top-2 left-1/2 -translate-x-1/2 -rotate-6" />
                                <img
                                    ref={studioRef}
                                    src="/images/collage/about-studio.webp"
                                    {...studioResponsiveProps}
                                    alt="Tienda física VAPRZ"
                                    width={800}
                                    height={597}
                                    loading="lazy"
                                    decoding="async"
                                    onLoad={onStudioLoad}
                                    onError={onStudioLoad}
                                    className="aspect-[4/3] w-full object-cover contrast-125 grayscale"
                                />
                            </div>
                            <span className="font-hand mt-2 block text-right text-xl text-[#C8DF2D]">pure cloud!</span>
                        </RevealOnce>
                    </div>

                    {promotionsEnabled && (
                        <>
                            <div className="mt-8 grid gap-3 sm:grid-cols-2">
                                {activeCoupons.slice(0, 2).map((coupon) => (
                                    <div key={coupon.id} className="border border-white/15 bg-[#161614] p-3">
                                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#C8DF2D] uppercase">
                                            <Tag className="h-3.5 w-3.5" />
                                            <span>CÓDIGO: {coupon.code}</span>
                                        </div>
                                        <p className="mt-1 text-xs font-semibold text-[#F4F2EA]">{coupon.name}</p>
                                        <p className="mt-0.5 text-[11px] text-[#A6A49B]">Mínimo {formatCop(coupon.minOrderCop, false)} COP</p>
                                    </div>
                                ))}
                            </div>

                            {activeGifts.length > 0 && (
                                <div className="mt-3 border border-[#C8DF2D]/40 bg-[#161614] p-3">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#C8DF2D] uppercase">
                                        <Gift className="h-3.5 w-3.5" />
                                        <span>REGALOS POR COMPRA ACTIVOS</span>
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#EAE8E0]">
                                        {activeGifts.map((gift) => (
                                            <span key={gift.id}>
                                                Desde <strong>{formatCop(gift.minOrderCop, false)}</strong> → {gift.giftLabel}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="mt-10 grid grid-cols-3 gap-4 border-t border-white/15 pt-6">
                    <div>
                        <p className="font-display text-3xl text-[#C8DF2D] sm:text-4xl">50+</p>
                        <p className="mt-1 text-[10px] font-bold tracking-wider text-[#A6A49B] uppercase">SABORES EN STOCK</p>
                    </div>
                    <div>
                        <p className="font-display text-3xl text-[#C8DF2D] sm:text-4xl">100%</p>
                        <p className="mt-1 text-[10px] font-bold tracking-wider text-[#A6A49B] uppercase">SELLOS ORIGINALES</p>
                    </div>
                    <div>
                        <p className="font-display text-3xl text-[#C8DF2D] sm:text-4xl">24H</p>
                        <p className="mt-1 text-[10px] font-bold tracking-wider text-[#A6A49B] uppercase">DESPACHO BOGOTÁ</p>
                    </div>
                </div>
            </div>

            <div className="urban-wall-lime relative overflow-hidden px-6 pt-14 pb-0 text-[#0D0D0C] sm:px-10 lg:px-14">
                <div className="grid h-full gap-6 sm:grid-cols-12">
                    <div className="flex flex-col justify-between pb-14 sm:col-span-7">
                        <div>
                            <span className="inline-flex items-center gap-1.5 bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                                {promotionsEnabled ? <Sparkles className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                                CUENTA VERIFICADA 18+
                            </span>
                            <h2 className="font-display mt-4 text-5xl leading-[0.9] tracking-tight uppercase sm:text-6xl">
                                ¿LISTO PARA TU PRÓXIMO DROP?
                            </h2>
                            <p className="mt-4 max-w-sm text-sm leading-relaxed font-medium text-[#1D1D1A]">
                                {promotionsEnabled
                                    ? 'Registra tu cuenta para guardar direcciones en Colombia, aplicar cupones y llevarte regalos automáticos según el valor de tu carrito.'
                                    : 'Registra tu cuenta 18+ para guardar direcciones de envío en Colombia, hacer seguimiento de guías y agilizar tu checkout.'}
                            </p>
                        </div>

                        <div className="mt-8">
                            <BrushLink href={isAuthenticated ? route('dashboard') : route('register')}>
                                {isAuthenticated ? 'IR A MI CUENTA' : 'CREAR MI CUENTA'}
                            </BrushLink>
                        </div>
                    </div>

                    <RevealOnce readyWhen={handReady} className="anim-reveal-clip relative flex items-end justify-end sm:col-span-5">
                        <span className="font-hand absolute top-2 right-2 -rotate-12 text-3xl font-bold text-[#0D0D0C]">let&apos;s go!</span>
                        <img
                            ref={handRef}
                            src="/images/collage/urban-hand-vape.webp"
                            alt="Mano sosteniendo pod VAPRZ"
                            width={600}
                            height={804}
                            loading="lazy"
                            decoding="async"
                            onLoad={onHandLoad}
                            onError={onHandLoad}
                            className="max-h-[360px] w-auto object-contain mix-blend-multiply brightness-110 contrast-125"
                        />
                    </RevealOnce>
                </div>
            </div>
        </section>
    );
}
