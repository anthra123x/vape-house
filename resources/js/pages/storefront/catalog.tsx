import { ProductCollageCard } from '@/components/storefront/ProductCollageCard';
import { InkDivider, InkStrokeBackdrop, LimeHighlight } from '@/components/urban/UrbanPrimitives';
import { UrbanStoreLayout } from '@/layouts/UrbanStoreLayout';
import { CARD_IMAGE_SIZES, preloadImageBatch } from '@/lib/imagePreload';
import { localizeCategoryName } from '@/lib/storefrontLabels';
import { Head, router } from '@inertiajs/react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface CatalogPageProps {
    items: App.Domains.Catalog.DTOs.ProductCardData[];
    pagination: {
        currentPage: number;
        lastPage: number;
        total: number;
        perPage: number;
    };
    filters: App.Domains.Catalog.DTOs.CatalogFilterData;
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    brands: App.Domains.Catalog.DTOs.BrandData[];
}

export default function CatalogPage({ items, pagination, filters, categories, brands }: CatalogPageProps) {
    const [cartOpen, setCartOpen] = useState(false);
    const [search, setSearch] = useState(filters.search ?? '');

    useEffect(() => {
        return preloadImageBatch(
            items.map((item) => ({ src: item.imagePath, sizes: CARD_IMAGE_SIZES })),
            { deferIdle: false },
        );
    }, [items]);

    const applyFilter = (patch: Partial<App.Domains.Catalog.DTOs.CatalogFilterData> & { page?: number }) => {
        const next: Record<string, string | number> = {};
        const merged = {
            search: patch.search !== undefined ? patch.search : filters.search,
            category: patch.category !== undefined ? patch.category : filters.category,
            brand: patch.brand !== undefined ? patch.brand : filters.brand,
            nicotine: patch.nicotine !== undefined ? patch.nicotine : filters.nicotine,
            sort: patch.sort !== undefined ? patch.sort : filters.sort,
        };

        if (merged.search) next.search = merged.search;
        if (merged.category) next.category = merged.category;
        if (merged.brand) next.brand = merged.brand;
        if (merged.nicotine !== null && merged.nicotine !== undefined) next.nicotine = merged.nicotine;
        if (merged.sort && merged.sort !== 'featured') next.sort = merged.sort;
        if (patch.page && patch.page > 1) next.page = patch.page;

        router.get(route('catalog.index'), next, { preserveState: true, preserveScroll: true });
    };

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        applyFilter({ search: search.trim() || null });
    };

    const hasActiveFilters = Boolean(filters.search || filters.category || filters.brand || filters.nicotine !== null);

    return (
        <UrbanStoreLayout cartOpenExternal={cartOpen} onCartOpenChangeExternal={setCartOpen}>
            <Head title="Catálogo" />

            <section className="mx-auto max-w-7xl overflow-x-clip px-4 py-10 sm:px-6 lg:px-8">
                <div className="flex flex-col justify-between gap-6 pb-6 md:flex-row md:items-end">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.18em] text-[#57564F] uppercase">ENVÍOS EN COLOMBIA · PESO COLOMBIANO (COP)</p>
                        <h1 className="font-display mt-1 text-5xl leading-[0.95] uppercase sm:text-6xl">
                            CATÁLOGO DE <LimeHighlight>VAPERS</LimeHighlight>
                        </h1>
                    </div>

                    <form onSubmit={handleSearch} className="relative isolate flex w-full max-w-md p-0.5">
                        <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={0} />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar modelo, sabor o marca..."
                            className="relative z-10 flex-1 bg-transparent px-4 py-3 text-base placeholder:text-[#78756C] focus:outline-hidden sm:py-2.5 sm:text-sm"
                        />
                        <button
                            type="submit"
                            className="relative z-10 inline-flex min-h-[44px] cursor-pointer items-center gap-2 bg-[#0D0D0C] px-4 py-2.5 text-xs font-bold tracking-wider text-[#C8DF2D] uppercase hover:bg-[#1E1E1B]"
                        >
                            <Search className="h-4 w-4" />
                            BUSCAR
                        </button>
                    </form>
                </div>
                <InkDivider />

                {/* Filters Bar */}
                <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
                    <div className="no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
                        <button
                            type="button"
                            onClick={() => applyFilter({ category: null })}
                            className={`relative isolate inline-flex min-h-[40px] shrink-0 cursor-pointer items-center px-4 py-1.5 text-xs font-bold tracking-wider uppercase transition-transform hover:-translate-y-0.5 ${
                                !filters.category ? 'text-[#C8DF2D]' : 'text-[#111110]'
                            }`}
                        >
                            <InkStrokeBackdrop
                                tone={!filters.category ? 'dark' : 'paper'}
                                strokeTone={!filters.category ? 'ink' : 'soft'}
                                variant={0}
                                strokeWidth={1.6}
                            />
                            <span className="relative z-10">Todas</span>
                        </button>
                        {categories.map((cat, idx) => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => applyFilter({ category: cat.slug })}
                                className={`relative isolate inline-flex min-h-[40px] shrink-0 cursor-pointer items-center px-4 py-1.5 text-xs font-bold tracking-wider uppercase transition-transform hover:-translate-y-0.5 ${
                                    filters.category === cat.slug ? 'text-[#C8DF2D]' : 'text-[#111110]'
                                }`}
                            >
                                <InkStrokeBackdrop
                                    tone={filters.category === cat.slug ? 'dark' : 'paper'}
                                    strokeTone={filters.category === cat.slug ? 'ink' : 'soft'}
                                    variant={((idx + 1) % 3) as 0 | 1 | 2}
                                    strokeWidth={1.6}
                                />
                                <span className="relative z-10">
                                    {localizeCategoryName(cat.name)} ({cat.productsCount})
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-xs sm:gap-3">
                        <span className="hidden items-center gap-1 font-bold text-[#57564F] uppercase sm:inline-flex">
                            <SlidersHorizontal className="h-3.5 w-3.5" /> Filtros:
                        </span>

                        <div className="relative isolate flex-1 sm:flex-none">
                            <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={0} strokeWidth={1.6} />
                            <select
                                aria-label="Filtrar por marca"
                                value={filters.brand ?? ''}
                                onChange={(e) => applyFilter({ brand: e.target.value || null })}
                                className="relative z-10 min-h-[42px] w-full bg-transparent px-3 py-1.5 font-semibold focus:outline-hidden"
                            >
                                <option value="">Todas las marcas</option>
                                {brands.map((brand) => (
                                    <option key={brand.id} value={brand.slug}>
                                        {brand.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="relative isolate flex-1 sm:flex-none">
                            <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={1} strokeWidth={1.6} />
                            <select
                                aria-label="Filtrar por nicotina"
                                value={filters.nicotine !== null && filters.nicotine !== undefined ? String(filters.nicotine) : ''}
                                onChange={(e) => applyFilter({ nicotine: e.target.value ? Number(e.target.value) : null })}
                                className="relative z-10 min-h-[42px] w-full bg-transparent px-3 py-1.5 font-semibold focus:outline-hidden"
                            >
                                <option value="">Cualquier nicotina</option>
                                <option value="0">0 mg (Sin nicotina / Kits)</option>
                                <option value="20">20 mg (2%)</option>
                                <option value="35">35 mg (3.5%)</option>
                                <option value="50">50 mg (5%)</option>
                            </select>
                        </div>

                        <div className="relative isolate flex-1 sm:flex-none">
                            <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={2} strokeWidth={1.6} />
                            <select
                                aria-label="Ordenar catálogo"
                                value={filters.sort ?? 'featured'}
                                onChange={(e) => applyFilter({ sort: e.target.value })}
                                className="relative z-10 min-h-[42px] w-full bg-transparent px-3 py-1.5 font-semibold focus:outline-hidden"
                            >
                                <option value="featured">Destacados</option>
                                <option value="price_asc">Menor precio COP</option>
                                <option value="price_desc">Mayor precio COP</option>
                                <option value="newest">Más recientes</option>
                            </select>
                        </div>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch('');
                                    router.get(route('catalog.index'));
                                }}
                                className="relative isolate inline-flex min-h-[42px] cursor-pointer items-center gap-1 px-3.5 py-1.5 font-bold text-[#0D0D0C] uppercase"
                            >
                                <InkStrokeBackdrop tone="lime" strokeTone="ink" variant={1} strokeWidth={1.6} />
                                <X className="relative z-10 h-3.5 w-3.5" />
                                <span className="relative z-10">Limpiar</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Grid */}
                {items.length === 0 ? (
                    <div className="relative isolate mt-12 p-12 text-center">
                        <InkStrokeBackdrop tone="paper" strokeTone="ink" variant={1} />
                        <p className="font-display relative z-10 text-3xl uppercase">NO ENCONTRAMOS REFERENCIAS</p>
                        <p className="relative z-10 mt-2 text-sm text-[#57564F]">Prueba ajustando los filtros de sabor, nicotina o categoría.</p>
                    </div>
                ) : (
                    <div className="mt-8 grid gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                        {items.map((product, index) => (
                            <ProductCollageCard
                                key={product.id}
                                product={product}
                                revealIndex={index}
                                priority={index < 3}
                                onAdded={() => setCartOpen(true)}
                            />
                        ))}
                    </div>
                )}

                {/* Pagination */}
                {pagination.lastPage > 1 && (
                    <div className="mt-10 flex items-center justify-center gap-2">
                        {Array.from({ length: pagination.lastPage }, (_, i) => i + 1).map((pageNum, idx) => {
                            const activePage = pagination.currentPage === pageNum;
                            return (
                                <button
                                    key={pageNum}
                                    type="button"
                                    onClick={() => applyFilter({ page: pageNum })}
                                    className={`relative isolate cursor-pointer px-4 py-1.5 text-xs font-bold transition-transform hover:-translate-y-0.5 ${
                                        activePage ? 'text-[#C8DF2D]' : 'text-[#0D0D0C]'
                                    }`}
                                >
                                    <InkStrokeBackdrop
                                        tone={activePage ? 'dark' : 'paper'}
                                        strokeTone="ink"
                                        variant={(idx % 3) as 0 | 1 | 2}
                                        strokeWidth={1.7}
                                    />
                                    <span className="relative z-10">{pageNum}</span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </section>
        </UrbanStoreLayout>
    );
}
