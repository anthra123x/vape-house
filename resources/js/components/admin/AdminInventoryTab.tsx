import { AdminOptionItem, AdminVariantRow } from '@/components/admin/types';
import { BrushButton } from '@/components/urban/UrbanPrimitives';
import { formatCop } from '@/lib/money';
import { router, useForm } from '@inertiajs/react';
import { FormEvent, useState } from 'react';

interface AdminInventoryTabProps {
    allVariants: AdminVariantRow[];
    brands: App.Domains.Catalog.DTOs.BrandData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    productTypes: AdminOptionItem[];
}

export function AdminInventoryTab({ allVariants, brands, categories, productTypes }: AdminInventoryTabProps) {
    const [stockDrafts, setStockDrafts] = useState<Record<number, number>>({});

    const productForm = useForm({
        name: '',
        brand_id: brands[0]?.id ?? 0,
        category_id: categories[0]?.id ?? 0,
        product_type: productTypes[0]?.value ?? 'disposable',
        tagline: '',
        description: '',
        puffs_count: '10000',
        battery_mah: '650',
        capacity_ml: '16.0',
        coil_resistance: '1.0 Ω Mesh',
        image_path: '/images/products/vape-disposable.webp',
        badge_text: 'NEW DROP',
        is_featured: true,
        flavor: 'Menta Polar',
        nicotine_mg: 50,
        price_cop: 68000,
        compare_at_price_cop: '',
        stock_quantity: 25,
    });

    const handleAdjustStock = (variantId: number, currentStock: number) => {
        const nextQty = stockDrafts[variantId] ?? currentStock;
        router.patch(
            route('admin.inventory.adjust', variantId),
            {
                stock_quantity: nextQty,
                reason: 'Ajuste manual desde Admin VAPRZ',
            },
            { preserveScroll: true },
        );
    };

    const handleCreateProduct = (e: FormEvent) => {
        e.preventDefault();
        productForm.post(route('admin.products.store'), {
            preserveScroll: true,
            onSuccess: () => productForm.reset('name', 'tagline', 'description'),
        });
    };

    return (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-7">
                <h2 className="font-display text-2xl uppercase">Control de Stock por SKU</h2>
                {allVariants.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 border border-[#0D0D0C] bg-[#F4F2EA] p-3 text-xs">
                        <div className="min-w-0">
                            <p className="font-bold">{v.label}</p>
                            <p className="text-[#57564F]">
                                SKU {v.sku} · {formatCop(v.priceCop)}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <input
                                type="number"
                                min={0}
                                value={stockDrafts[v.id] ?? v.stockQuantity}
                                onChange={(e) =>
                                    setStockDrafts((prev) => ({
                                        ...prev,
                                        [v.id]: Number(e.target.value),
                                    }))
                                }
                                className="w-20 border border-[#0D0D0C] bg-[#EAE8E0] px-2 py-1 text-center font-bold"
                            />
                            <button
                                type="button"
                                onClick={() => handleAdjustStock(v.id, v.stockQuantity)}
                                className="cursor-pointer bg-[#0D0D0C] px-3 py-1.5 font-bold text-[#C8DF2D] uppercase"
                            >
                                GUARDAR
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-3 border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5 text-xs lg:col-span-5">
                <h3 className="font-display text-2xl uppercase">Publicar Nuevo Producto</h3>
                <input
                    type="text"
                    placeholder="Nombre del producto"
                    value={productForm.data.name}
                    onChange={(e) => productForm.setData('name', e.target.value)}
                    className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                    required
                />
                <div className="grid grid-cols-2 gap-2">
                    <select
                        value={productForm.data.brand_id}
                        onChange={(e) => productForm.setData('brand_id', Number(e.target.value))}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-2"
                    >
                        {brands.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={productForm.data.category_id}
                        onChange={(e) => productForm.setData('category_id', Number(e.target.value))}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-2.5 py-2"
                    >
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                </div>
                <textarea
                    placeholder="Descripción técnica"
                    value={productForm.data.description}
                    onChange={(e) => productForm.setData('description', e.target.value)}
                    rows={3}
                    className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                    required
                />
                <div className="grid grid-cols-2 gap-2">
                    <input
                        type="text"
                        placeholder="Sabor inicial"
                        value={productForm.data.flavor}
                        onChange={(e) => productForm.setData('flavor', e.target.value)}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                        required
                    />
                    <input
                        type="number"
                        placeholder="Precio COP"
                        value={productForm.data.price_cop}
                        onChange={(e) => productForm.setData('price_cop', Number(e.target.value))}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                        required
                    />
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <input
                        type="number"
                        placeholder="Stock inicial"
                        value={productForm.data.stock_quantity}
                        onChange={(e) => productForm.setData('stock_quantity', Number(e.target.value))}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                        required
                    />
                    <select
                        value={productForm.data.image_path}
                        onChange={(e) => productForm.setData('image_path', e.target.value)}
                        className="border border-[#0D0D0C] bg-[#EAE8E0] px-2 py-2"
                    >
                        <option value="/images/products/vape-disposable.webp">Foto Desechable</option>
                        <option value="/images/products/vape-pod.webp">Foto Pod Kit</option>
                        <option value="/images/products/vape-eliquid.webp">Foto E-Liquid</option>
                        <option value="/images/products/vape-accessories.webp">Foto Accesorios</option>
                    </select>
                </div>
                <BrushButton type="submit" disabled={productForm.processing} className="w-full">
                    PUBLICAR DROP
                </BrushButton>
            </form>
        </div>
    );
}
