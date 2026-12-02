import { ProductCollageCard } from '@/components/storefront/ProductCollageCard';
import { WhatsAppInquiryAction } from '@/components/storefront/WhatsAppContact';
import { BrushButton, LimeHighlight, TapeStrip } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { formatCop } from '@/lib/money';
import { type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Battery, Check, Droplet, Flame, Minus, Plus, ShieldAlert, Zap } from 'lucide-react';
import { useState } from 'react';

interface ProductShowProps {
    product: App.Domains.Catalog.DTOs.ProductDetailData;
    related: App.Domains.Catalog.DTOs.ProductCardData[];
}

export default function ProductShow({ product, related }: ProductShowProps) {
    const { store } = usePage<SharedData>().props;
    const { card } = product;
    const defaultVariant = card.variants.find((v) => v.id === card.defaultVariantId) ?? card.variants[0];

    const [selectedVariantId, setSelectedVariantId] = useState<number>(defaultVariant?.id ?? 0);
    const [quantity, setQuantity] = useState<number>(1);
    const [adding, setAdding] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);

    const activeVariant = card.variants.find((v) => v.id === selectedVariantId) ?? defaultVariant;

    const handleAddToCart = () => {
        if (!activeVariant || activeVariant.availableStock <= 0) return;
        setAdding(true);
        router.post(
            route('cart.add'),
            {
                variant_id: activeVariant.id,
                quantity,
            },
            {
                preserveScroll: true,
                onSuccess: () => setCartOpen(true),
                onFinish: () => setAdding(false),
            },
        );
    };

    return (
        <UrbanStoreLayout cartOpenExternal={cartOpen} onCartOpenChangeExternal={setCartOpen}>
            <Head title={card.name} />

            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="mb-6 flex items-center gap-2 text-xs font-bold tracking-wider text-[#57564F] uppercase">
                    <Link href={route('catalog.index')} className="hover:text-[#0D0D0C]">
                        CATÁLOGO
                    </Link>
                    <span>/</span>
                    <Link href={route('catalog.index', { category: card.categorySlug })} className="hover:text-[#0D0D0C]">
                        {card.categoryName}
                    </Link>
                    <span>/</span>
                    <span className="text-[#0D0D0C]">{card.name}</span>
                </div>

                <div className="grid gap-10 lg:grid-cols-12">
                    {/* Left Photo Frame */}
                    <div className="lg:col-span-6">
                        <div className="relative border-2 border-[#0D0D0C] bg-[#0D0D0C] p-3 shadow-[10px_10px_0px_0px_#C8DF2D]">
                            <TapeStrip className="absolute -top-2 left-8 -rotate-3" />
                            <TapeStrip className="absolute -top-2 right-8 rotate-3" />
                            <img
                                src={card.imagePath}
                                alt={card.name}
                                className="aspect-[4/3] w-full object-cover contrast-125 grayscale transition-all duration-300 hover:grayscale-0"
                            />
                            <div className="mt-3 flex items-center justify-between px-1 text-xs text-[#A6A49B]">
                                <span className="font-bold tracking-widest text-[#C8DF2D] uppercase">
                                    {card.brandName} · SKU {activeVariant?.sku}
                                </span>
                                <span className="font-hand text-base text-[#EAE8E0]">garantía original</span>
                            </div>
                        </div>

                        {/* Tech Specs Strip */}
                        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {card.puffsCount && (
                                <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                                    <Flame className="h-4 w-4 text-[#0D0D0C]" />
                                    <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Puffs</p>
                                    <p className="font-display text-xl">{card.puffsCount.toLocaleString('es-CO')}</p>
                                </div>
                            )}
                            {card.batteryMah && (
                                <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                                    <Battery className="h-4 w-4 text-[#0D0D0C]" />
                                    <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Batería</p>
                                    <p className="font-display text-xl">{card.batteryMah} mAh</p>
                                </div>
                            )}
                            {card.capacityMl && (
                                <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                                    <Droplet className="h-4 w-4 text-[#0D0D0C]" />
                                    <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Capacidad</p>
                                    <p className="font-display text-xl">{card.capacityMl} ml</p>
                                </div>
                            )}
                            {product.coilResistance && (
                                <div className="border border-[#0D0D0C] bg-[#F4F2EA] p-3">
                                    <Zap className="h-4 w-4 text-[#0D0D0C]" />
                                    <p className="mt-1 text-[10px] font-bold text-[#57564F] uppercase">Coil</p>
                                    <p className="text-sm font-bold">{product.coilResistance}</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Variant & Buy Box */}
                    <div className="flex flex-col justify-between lg:col-span-6">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="bg-[#0D0D0C] px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-[#C8DF2D] uppercase">
                                    {card.categoryName}
                                </span>
                                {card.badgeText && (
                                    <span className="border border-[#0D0D0C] bg-[#C8DF2D] px-2.5 py-1 text-[10px] font-bold tracking-[0.14em] text-[#0D0D0C] uppercase">
                                        {card.badgeText}
                                    </span>
                                )}
                            </div>

                            <h1 className="font-display mt-3 text-4xl leading-[0.95] uppercase sm:text-5xl">{card.name}</h1>

                            {card.tagline && <p className="mt-2 text-sm font-semibold text-[#57564F]">{card.tagline}</p>}

                            <div className="mt-5 flex items-baseline gap-3 border-y-2 border-[#0D0D0C] py-4">
                                <span className="font-display text-4xl text-[#0D0D0C]">
                                    <LimeHighlight>{formatCop(activeVariant?.priceCop ?? card.minPriceCop)}</LimeHighlight>
                                </span>
                                {activeVariant?.compareAtPriceCop && activeVariant.compareAtPriceCop > activeVariant.priceCop && (
                                    <span className="text-base text-[#57564F] line-through">{formatCop(activeVariant.compareAtPriceCop)}</span>
                                )}
                            </div>

                            <p className="mt-5 text-sm leading-relaxed text-[#2E2E2A]">{product.description}</p>

                            {/* Variant Picker */}
                            <div className="mt-6">
                                <div className="flex items-center justify-between text-xs font-bold tracking-wider uppercase">
                                    <span>ELIGE SABOR / VARIANTE</span>
                                    <span className="text-[#57564F]">
                                        {activeVariant && activeVariant.availableStock > 0
                                            ? `${activeVariant.availableStock} unidades disponibles`
                                            : 'Agotado'}
                                    </span>
                                </div>

                                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                                    {card.variants.map((variant) => {
                                        const isSelected = variant.id === activeVariant?.id;
                                        const outOfStock = variant.availableStock <= 0;

                                        return (
                                            <button
                                                key={variant.id}
                                                type="button"
                                                disabled={outOfStock}
                                                onClick={() => {
                                                    setSelectedVariantId(variant.id);
                                                    setQuantity(1);
                                                }}
                                                className={`flex cursor-pointer items-center justify-between border-2 p-3 text-left transition-all ${
                                                    isSelected
                                                        ? 'border-[#0D0D0C] bg-[#0D0D0C] text-[#EAE8E0]'
                                                        : 'border-[#0D0D0C]/30 bg-[#F4F2EA] text-[#111110] hover:border-[#0D0D0C]'
                                                } ${outOfStock ? 'cursor-not-allowed opacity-45' : ''}`}
                                            >
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        {variant.colorHex && (
                                                            <span
                                                                className="inline-block h-3 w-3 shrink-0 rounded-full border border-white/40"
                                                                style={{ backgroundColor: variant.colorHex }}
                                                            />
                                                        )}
                                                        <span className="truncate text-xs font-bold">{variant.flavor}</span>
                                                    </div>
                                                    <p className={`mt-0.5 text-[11px] ${isSelected ? 'text-[#A6A49B]' : 'text-[#57564F]'}`}>
                                                        {variant.nicotineMg}mg · {formatCop(variant.priceCop, false)}
                                                    </p>
                                                </div>
                                                {isSelected && <Check className="h-4 w-4 shrink-0 text-[#C8DF2D]" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Quantity + CTA */}
                            <div className="mt-7 flex flex-wrap items-center gap-4">
                                <div className="inline-flex items-center border-2 border-[#0D0D0C] bg-[#F4F2EA]">
                                    <button
                                        type="button"
                                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                        className="cursor-pointer px-3.5 py-3 hover:bg-[#DFDDD3]"
                                        aria-label="Restar unidad"
                                    >
                                        <Minus className="h-4 w-4" />
                                    </button>
                                    <span className="px-4 text-sm font-bold">{quantity}</span>
                                    <button
                                        type="button"
                                        onClick={() => setQuantity((q) => Math.min(activeVariant?.availableStock ?? 1, q + 1))}
                                        className="cursor-pointer px-3.5 py-3 hover:bg-[#DFDDD3]"
                                        aria-label="Sumar unidad"
                                    >
                                        <Plus className="h-4 w-4" />
                                    </button>
                                </div>

                                <BrushButton
                                    type="button"
                                    disabled={adding || !activeVariant || activeVariant.availableStock <= 0}
                                    onClick={handleAddToCart}
                                    className="flex-1 py-3.5 text-sm"
                                >
                                    {activeVariant && activeVariant.availableStock > 0
                                        ? adding
                                            ? 'AGREGANDO...'
                                            : 'AGREGAR A LA BOLSA'
                                        : 'SIN STOCK'}
                                </BrushButton>
                            </div>

                            <WhatsAppInquiryAction whatsapp={store.whatsapp} productName={card.name} variantLabel={activeVariant?.flavor} />

                            <div className="mt-5 flex items-start gap-2.5 border border-[#0D0D0C]/20 bg-[#DFDDD3] p-3 text-xs text-[#43423C]">
                                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0D0D0C]" />
                                <span>
                                    Venta regulada 18+. Recuerda iniciar sesión o crear tu cuenta para aplicar cupones y desbloquear regalos por
                                    compra.
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Related Products */}
                {related.length > 0 && (
                    <div className="mt-16 border-t-2 border-[#0D0D0C] pt-12">
                        <h2 className="font-display mb-6 text-3xl uppercase">
                            TAMBIÉN TE PUEDE <LimeHighlight>INTERESAR</LimeHighlight>
                        </h2>
                        <div className="grid gap-7 md:grid-cols-3">
                            {related.map((item) => (
                                <ProductCollageCard key={item.id} product={item} onAdded={() => setCartOpen(true)} />
                            ))}
                        </div>
                    </div>
                )}
            </section>
        </UrbanStoreLayout>
    );
}
