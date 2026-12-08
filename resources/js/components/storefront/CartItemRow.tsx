import { buildResponsiveImageProps, resolveStorefrontImageSrc } from '@/lib/imagePreload';
import { formatCop } from '@/lib/money';
import { Link } from '@inertiajs/react';
import { Minus, Plus, Trash2 } from 'lucide-react';

interface CartItemRowProps {
    item: App.Domains.Cart.DTOs.CartItemData;
    busy: boolean;
    onUpdateQty: (itemId: number, nextQty: number) => void;
    onRemove: (itemId: number) => void;
    onNavigate: () => void;
}

export function CartItemRow({ item, busy, onUpdateQty, onRemove, onNavigate }: CartItemRowProps) {
    const responsiveProps = buildResponsiveImageProps(item.imagePath, '80px');

    return (
        <div className="flex gap-3 border border-[#0D0D0C]/20 bg-[#F4F2EA] p-3">
            <div className="h-20 w-20 shrink-0 border border-[#0D0D0C] bg-[#F7F6F1] p-1">
                <img
                    src={resolveStorefrontImageSrc(item.imagePath)}
                    {...responsiveProps}
                    alt={item.productName}
                    width={80}
                    height={80}
                    loading="eager"
                    decoding="async"
                    className="h-full w-full object-contain mix-blend-multiply"
                />
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                    <div className="flex items-start justify-between gap-2">
                        <Link
                            href={route('catalog.show', item.productSlug)}
                            onClick={onNavigate}
                            className="truncate text-sm font-bold text-[#111110] hover:underline"
                        >
                            {item.productName}
                        </Link>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => onRemove(item.id)}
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
                            disabled={busy}
                            onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                            className="cursor-pointer px-2 py-1 hover:bg-[#DFDDD3]"
                            aria-label="Disminuir cantidad"
                        >
                            <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 text-xs font-bold">{item.quantity}</span>
                        <button
                            type="button"
                            disabled={busy || item.quantity >= item.availableStock}
                            onClick={() => onUpdateQty(item.id, item.quantity + 1)}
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
    );
}
