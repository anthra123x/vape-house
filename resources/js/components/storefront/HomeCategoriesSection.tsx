import { RevealOnce } from '@/components/urban/RevealOnce';
import { ScribbleArrow, TornEdgeDivider } from '@/components/urban/UrbanPrimitives';
import { formatCop } from '@/lib/money';
import { Link } from '@inertiajs/react';
import { Cpu, Droplets, Flame, Truck, Wrench } from 'lucide-react';

interface HomeCategoriesSectionProps {
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    shippingHighlights: App.Domains.Shipping.DTOs.HomeShippingHighlightData[];
}

const categoryIcon = (iconKey: string | null) => {
    switch (iconKey) {
        case 'flame':
            return <Flame className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.55} />;
        case 'cpu':
            return <Cpu className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.55} />;
        case 'droplets':
            return <Droplets className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.55} />;
        default:
            return <Wrench className="h-7 w-7 text-[#C8DF2D]" strokeWidth={1.55} />;
    }
};

export function HomeCategoriesSection({ categories, shippingHighlights }: HomeCategoriesSectionProps) {
    return (
        <div className="relative z-20 overflow-x-clip py-2">
            <div className="origin-center lg:scale-x-[1.03] lg:-rotate-[1.25deg]">
                <TornEdgeDivider fill="#0E0E0D" />
                <section className="urban-grain-dark py-11 text-[#EAE8E0] sm:py-16">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:rotate-[1.25deg] lg:px-8">
                        <div className="grid gap-10 lg:grid-cols-12">
                            <div className="lg:col-span-3">
                                <h2 className="font-display text-4xl leading-[0.95] tracking-tight uppercase sm:text-5xl">
                                    <span className="block text-[#EAE8E0]">QUÉ</span>
                                    <span className="block text-[#C8DF2D]">RODAMOS</span>
                                </h2>
                                <ScribbleArrow className="mt-4" />
                                <p className="mt-4 text-xs leading-relaxed text-[#A6A49B]">
                                    Curaduría 100% original con tarifas claras por transportadora en toda Colombia.
                                </p>
                            </div>

                            <RevealOnce className="grid gap-8 sm:grid-cols-2 lg:col-span-9 lg:grid-cols-4">
                                {categories.map((cat) => (
                                    <Link
                                        key={cat.id}
                                        href={route('catalog.index', { category: cat.slug })}
                                        className="anim-stagger-child group flex flex-col justify-between border-l border-white/15 pl-4 transition-colors hover:border-[#C8DF2D]"
                                    >
                                        <div>
                                            <div className="mb-3">{categoryIcon(cat.iconKey)}</div>
                                            <h3 className="text-sm font-bold tracking-[0.12em] text-[#EAE8E0] uppercase group-hover:text-[#C8DF2D]">
                                                {cat.name}
                                            </h3>
                                            <p className="mt-2 text-xs leading-relaxed text-[#A6A49B]">{cat.description}</p>
                                        </div>
                                        <span className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#EAE8E0] group-hover:text-[#C8DF2D]">
                                            <span>{cat.productsCount} refs</span>
                                            <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                                                →
                                            </span>
                                        </span>
                                    </Link>
                                ))}
                            </RevealOnce>
                        </div>

                        {shippingHighlights.length > 0 && (
                            <div className="mt-12 grid gap-6 border-t border-white/15 pt-8 sm:grid-cols-3">
                                {shippingHighlights.map((rate) => (
                                    <div key={rate.rateId} className="flex items-start gap-3 border-l border-[#C8DF2D]/35 pl-3.5">
                                        <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#C8DF2D]" strokeWidth={1.65} />
                                        <div className="min-w-0 text-xs">
                                            <p className="font-bold tracking-wide text-[#F4F2EA] uppercase">
                                                {rate.carrierName} · {formatCop(rate.baseRateCop, false)}
                                            </p>
                                            <p className="mt-0.5 text-[#A6A49B]">
                                                {rate.zoneName} ({rate.estimatedDaysMin}–{rate.estimatedDaysMax} días)
                                                {rate.freeShippingThresholdCop
                                                    ? ` · Gratis desde ${formatCop(rate.freeShippingThresholdCop, false)}`
                                                    : ''}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
                <TornEdgeDivider fill="#0E0E0D" flip />
            </div>
        </div>
    );
}
