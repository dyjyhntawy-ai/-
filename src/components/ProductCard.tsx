import { useState } from 'react';
import { Minus, Package, Plus, ScanBarcode } from 'lucide-react';
import { CATEGORY_LABELS, formatIQD, PRODUCT_IMAGES } from '../data/catalog';
import { Product } from '../types';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAdd: (product: Product) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onShowBarcode: (product: Product) => void;
}

export function ProductCard({
  product,
  quantityInCart,
  onAdd,
  onUpdateQty,
  onShowBarcode,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const imageSrc = PRODUCT_IMAGES[product.imageKey] || PRODUCT_IMAGES.white_seeds;
  const outOfStock = product.stock <= 0;

  return (
    <article className="group flex flex-col bg-white border border-[#E5E4DF] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* 4:3 Uniform Studio Photography */}
      <div className="relative aspect-[4/3] w-full bg-[#F2F1EE] overflow-hidden">
        {!imgFailed ? (
          <img
            src={imageSrc}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#7A756F] bg-gradient-to-br from-[#F2F1EE] to-[#E5E4DF]">
            <Package className="w-8 h-8" />
            <span className="text-xs font-medium">{product.name}</span>
          </div>
        )}
      </div>

      {/* Product Body */}
      <div className="flex flex-col flex-1 p-4">
        {/* Quiet 1-line unboxed metadata */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#6B6660] mb-1.5">
          <span className="truncate">
            {CATEGORY_LABELS[product.category]} · {product.weight}
          </span>
          <button
            type="button"
            onClick={() => onShowBarcode(product)}
            title="عرض وطباعة الباركود"
            className="inline-flex items-center gap-1 text-[#5E5A56] hover:text-[#1B5E3C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ScanBarcode className="w-3.5 h-3.5" />
            <span className="font-mono text-[11px] tabular-nums" dir="ltr">
              {product.barcode.slice(-6)}
            </span>
          </button>
        </div>

        {/* Title */}
        <h3 className="font-display text-base font-bold text-[#1A1817] leading-snug mb-1">
          {product.name}
        </h3>

        {/* Description */}
        <p className="text-xs text-[#5E5A56] leading-relaxed line-clamp-2 mb-4">
          {product.description}
        </p>

        {/* Bottom Baseline: Price + Action */}
        <div className="mt-auto pt-3 border-t border-[#F0EFEA] flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[15px] font-semibold text-[#1A1817] tabular-nums">
              {formatIQD(product.price)}
            </p>
            <p className="text-[11px] text-[#7A756F] tabular-nums">
              {outOfStock ? 'نفدت الكمية' : `المتوفر: ${product.stock}`}
            </p>
          </div>

          {quantityInCart > 0 ? (
            <div className="inline-flex items-center gap-1 border border-[#1B5E3C] rounded-lg p-0.5 bg-[#1B5E3C]/5">
              <button
                type="button"
                aria-label={`تقليل كمية ${product.name}`}
                onClick={() => onUpdateQty(product.id, -1)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#1B5E3C] hover:bg-[#1B5E3C]/10 transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="min-w-[24px] text-center font-mono text-sm font-semibold text-[#1B5E3C] tabular-nums">
                {quantityInCart}
              </span>
              <button
                type="button"
                aria-label={`زيادة كمية ${product.name}`}
                onClick={() => onUpdateQty(product.id, 1)}
                disabled={quantityInCart >= product.stock}
                className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#1B5E3C] hover:bg-[#1B5E3C]/10 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onAdd(product)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] disabled:bg-[#B8B5AE] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>أضف للسلة</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
