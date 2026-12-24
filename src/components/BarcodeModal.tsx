import { useState } from 'react';
import { Check, Copy, Plus, Printer, X } from 'lucide-react';
import { CATEGORY_LABELS, formatIQD } from '../data/catalog';
import { Product } from '../types';
import { BarcodeSvg } from './BarcodeSvg';

interface BarcodeModalProps {
  product: Product | null;
  shopName: string;
  onClose: () => void;
  onAddToCart: (product: Product) => void;
}

export function BarcodeModal({ product, shopName, onClose, onAddToCart }: BarcodeModalProps) {
  const [copied, setCopied] = useState(false);

  if (!product) return null;

  async function handleCopy() {
    if (!product) return;
    try {
      await navigator.clipboard.writeText(product.barcode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1817]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-[#E5E4DF] rounded-xl shadow-xl overflow-hidden print-area"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ECECE8] no-print">
          <h3 className="font-display text-base font-bold text-[#1A1817]">
            بطاقة الباركود والتسعير
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 text-[#5E5A56] hover:text-[#1A1817] rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="space-y-1">
            <p className="text-xs text-[#6B6660]">
              {shopName} · {CATEGORY_LABELS[product.category]} · {product.weight}
            </p>
            <h4 className="font-display text-xl font-bold text-[#1A1817]">
              {product.name}
            </h4>
            <p className="font-mono text-lg font-semibold text-[#1B5E3C] tabular-nums">
              {formatIQD(product.price)}
            </p>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E5E4DF] rounded-lg p-4 flex flex-col items-center justify-center">
            <BarcodeSvg value={product.barcode} height={64} width={2} fontSize={14} />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 no-print">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E8E6E1] rounded-lg transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#1B5E3C]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ الرقم'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E8E6E1] rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة الملصق</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onAddToCart(product);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة للسلة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
