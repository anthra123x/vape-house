import { AdminOptionItem, AdminProductRow, AdminVariantRow } from '@/components/admin/types';
import { BrushButton } from '@/components/urban/UrbanPrimitives';
import { resolveStorefrontImageSrc } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { router, useForm } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

interface AdminInventoryTabProps {
    allVariants: AdminVariantRow[];
    adminProducts: AdminProductRow[];
    brands: App.Domains.Catalog.DTOs.BrandData[];
    categories: App.Domains.Catalog.DTOs.CategoryData[];
    productTypes: AdminOptionItem[];
}

const FACE_ORDER_LABELS = ['Frontal', 'Lateral der.', 'Posterior', 'Lateral izq.'];

function faceLabel(index: number): string {
    return FACE_ORDER_LABELS[index] ?? `Vista ${index + 1}`;
}

export function AdminInventoryTab({ allVariants, adminProducts, brands, categories, productTypes }: AdminInventoryTabProps) {
    const [stockDrafts, setStockDrafts] = useState<Record<number, number>>({});
    const [selectedProductId, setSelectedProductId] = useState<number>(adminProducts[0]?.id ?? 0);
    const [faceDrafts, setFaceDrafts] = useState<string[]>(adminProducts[0]?.galleryPaths ?? []);
    const [newFacePath, setNewFacePath] = useState('');
    const [gallerySaving, setGallerySaving] = useState(false);

    const selectedProduct = adminProducts.find((p) => p.id === selectedProductId) ?? adminProducts[0] ?? null;

    useEffect(() => {
        if (selectedProduct) {
            setFaceDrafts(selectedProduct.galleryPaths.length > 0 ? selectedProduct.galleryPaths : [selectedProduct.imagePath]);
        }
    }, [selectedProduct]);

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
        gallery_paths: [] as string[],
        badge_text: 'NEW DROP',
        is_featured: true,
        flavor: 'Menta Polar',
        nicotine_mg: 50,
        price_cop: 68000,
        compare_at_price_cop: '',
        stock_quantity: 25,
    });
    const [extraFacesInput, setExtraFacesInput] = useState('');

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
        const extraFaces = extraFacesInput
            .split(/\r?\n|,/)
            .map((line) => line.trim())
            .filter(Boolean);

        productForm.transform((data) => ({
            ...data,
            gallery_paths: extraFaces,
        }));

        productForm.post(route('admin.products.store'), {
            preserveScroll: true,
            onSuccess: () => {
                productForm.reset('name', 'tagline', 'description');
                setExtraFacesInput('');
            },
        });
    };

    const handleAddFace = () => {
        const trimmed = newFacePath.trim();
        if (!trimmed || faceDrafts.includes(trimmed) || faceDrafts.length >= 24) return;
        setFaceDrafts((prev) => [...prev, trimmed]);
        setNewFacePath('');
    };

    const moveFace = (index: number, delta: -1 | 1) => {
        const target = index + delta;
        if (target < 0 || target >= faceDrafts.length) return;
        setFaceDrafts((prev) => {
            const copy = [...prev];
            const [item] = copy.splice(index, 1);
            copy.splice(target, 0, item);
            return copy;
        });
    };

    const removeFace = (index: number) => {
        if (faceDrafts.length <= 1) return;
        setFaceDrafts((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleSaveGallery = () => {
        if (!selectedProduct || faceDrafts.length === 0) return;
        setGallerySaving(true);
        router.patch(
            route('admin.products.gallery', selectedProduct.id),
            { gallery_paths: faceDrafts },
            {
                preserveScroll: true,
                onFinish: () => setGallerySaving(false),
            },
        );
    };

    return (
        <div className="mt-6 grid gap-8 lg:grid-cols-12">
            <div className="space-y-8 lg:col-span-7">
                <div className="space-y-2.5">
                    <h2 className="font-display text-2xl uppercase">Control de Stock por SKU</h2>
                    {allVariants.map((v) => (
                        <div
                            key={v.id}
                            className="flex flex-wrap items-center justify-between gap-3 border border-[#0D0D0C] bg-[#F4F2EA] p-3 text-xs"
                        >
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

                {selectedProduct && (
                    <div className="space-y-4 border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-display text-2xl uppercase">Vistas 360° por Modelo</h2>
                                <p className="mt-0.5 text-[11px] text-[#57564F]">
                                    Sube las caras ordenadas (Frontal, Costado der., Posterior, Costado izq.) para habilitar giro 360° por arrastre.
                                </p>
                            </div>
                            <select
                                aria-label="Seleccionar producto para editar caras 360"
                                value={selectedProduct.id}
                                onChange={(e) => setSelectedProductId(Number(e.target.value))}
                                className="border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 font-bold"
                            >
                                {adminProducts.map((product) => (
                                    <option key={product.id} value={product.id}>
                                        {product.name} ({product.galleryPaths.length} {product.galleryPaths.length === 1 ? 'cara' : 'caras'})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {faceDrafts.map((faceUrl, idx) => (
                                <div key={`${faceUrl}-${idx}`} className="flex flex-col border border-[#0D0D0C] bg-[#EAE8E0] p-2">
                                    <div className="flex aspect-square items-center justify-center overflow-hidden bg-white p-1.5">
                                        <img
                                            src={resolveStorefrontImageSrc(faceUrl)}
                                            alt={faceLabel(idx)}
                                            className="h-full w-full object-contain mix-blend-multiply"
                                        />
                                    </div>
                                    <p className="mt-1.5 truncate text-[10px] font-bold tracking-wider uppercase">{faceLabel(idx)}</p>
                                    <p className="truncate text-[10px] text-[#57564F]" title={faceUrl}>
                                        {faceUrl}
                                    </p>
                                    <div className="mt-2 flex items-center justify-between gap-1">
                                        <div className="flex gap-1">
                                            <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() => moveFace(idx, -1)}
                                                aria-label="Mover cara antes"
                                                className="cursor-pointer border border-[#0D0D0C] bg-[#F4F2EA] p-1 disabled:opacity-35"
                                            >
                                                <ArrowLeft className="h-3 w-3" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={idx === faceDrafts.length - 1}
                                                onClick={() => moveFace(idx, 1)}
                                                aria-label="Mover cara después"
                                                className="cursor-pointer border border-[#0D0D0C] bg-[#F4F2EA] p-1 disabled:opacity-35"
                                            >
                                                <ArrowRight className="h-3 w-3" />
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={faceDrafts.length <= 1}
                                            onClick={() => removeFace(idx)}
                                            aria-label="Eliminar cara"
                                            className="cursor-pointer border border-[#0D0D0C] bg-[#F4F2EA] p-1 text-[#B91C1C] disabled:opacity-35"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                                type="text"
                                placeholder="/images/products/modelo-lado.webp o https://..."
                                value={newFacePath}
                                onChange={(e) => setNewFacePath(e.target.value)}
                                className="flex-1 border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                            />
                            <button
                                type="button"
                                onClick={handleAddFace}
                                className="inline-flex cursor-pointer items-center justify-center gap-1.5 border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2 font-bold uppercase hover:bg-[#DFDDD3]"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Agregar cara</span>
                            </button>
                        </div>

                        <div className="flex justify-end">
                            <BrushButton type="button" disabled={gallerySaving || faceDrafts.length === 0} onClick={handleSaveGallery}>
                                {gallerySaving ? 'GUARDANDO...' : 'GUARDAR VISTAS 360°'}
                            </BrushButton>
                        </div>
                    </div>
                )}
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-3 self-start border-2 border-[#0D0D0C] bg-[#F4F2EA] p-5 text-xs lg:col-span-5">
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
                <div>
                    <label htmlFor="admin-extra-faces" className="mb-1 block text-[10px] font-bold tracking-wider text-[#57564F] uppercase">
                        Caras 360° adicionales (opcional, 1 URL o ruta por línea)
                    </label>
                    <textarea
                        id="admin-extra-faces"
                        rows={3}
                        placeholder={`/images/products/cara-lateral-der.webp\n/images/products/cara-posterior.webp\n/images/products/cara-lateral-izq.webp`}
                        value={extraFacesInput}
                        onChange={(e) => setExtraFacesInput(e.target.value)}
                        className="w-full border border-[#0D0D0C] bg-[#EAE8E0] px-3 py-2"
                    />
                </div>
                <BrushButton type="submit" disabled={productForm.processing} className="w-full">
                    PUBLICAR DROP
                </BrushButton>
            </form>
        </div>
    );
}
