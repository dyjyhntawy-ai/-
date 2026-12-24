import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, Check, Printer, QrCode, ScanBarcode, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS, formatIQD } from '../data/catalog';
import { Product, StoreSettings } from '../types';
import { playScanBeep } from '../utils/audio';
import { BarcodeSvg } from './BarcodeSvg';
import { StoreQrPanel } from './StoreQrPanel';

interface ScanRecord {
  id: string;
  barcode: string;
  productName: string;
  price: number;
  time: string;
  found: boolean;
}

interface BarcodeScannerViewProps {
  products: Product[];
  settings: StoreSettings;
  onAddToCart: (product: Product) => void;
  onOpenCart: () => void;
  cartCount: number;
}

export function BarcodeScannerView({
  products,
  settings,
  onAddToCart,
  onOpenCart,
  cartCount,
}: BarcodeScannerViewProps) {
  const [mode, setMode] = useState<'store_qr' | 'product_scan'>('store_qr');
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastScannedProduct, setLastScannedProduct] = useState<Product | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState(false);
  const [history, setHistory] = useState<ScanRecord[]>([]);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const inputRef = useRef<HTMLInputElement | null>(null);

  const productsRef = useRef(products);
  productsRef.current = products;

  function processBarcode(rawCode: string, source: 'camera' | 'manual' | 'quick') {
    const code = rawCode.trim();
    if (!code) return;

    const now = Date.now();
    if (source === 'camera' && lastScanRef.current.code === code && now - lastScanRef.current.at < 1800) {
      return;
    }
    lastScanRef.current = { code, at: now };

    const matched = productsRef.current.find(
      (p) => p.barcode.toLowerCase() === code.toLowerCase(),
    );

    const timeLabel = new Intl.DateTimeFormat('ar-IQ', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());

    if (matched) {
      playScanBeep(true);
      onAddToCart(matched);
      setLastScannedProduct(matched);
      setFeedbackError(false);
      setFeedbackMessage(`تمت إضافة «${matched.name}» (${formatIQD(matched.price)}) إلى السلة.`);
      setHistory((prev) => [
        {
          id: `${now}-${code}`,
          barcode: code,
          productName: matched.name,
          price: matched.price,
          time: timeLabel,
          found: true,
        },
        ...prev.slice(0, 14),
      ]);
      setManualCode('');
    } else {
      playScanBeep(false);
      setLastScannedProduct(null);
      setFeedbackError(true);
      setFeedbackMessage(`لم يتم العثور على منتج مطابق للباركود: ${code}`);
      setHistory((prev) => [
        {
          id: `${now}-${code}`,
          barcode: code,
          productName: 'غير موجود في الكتالوج',
          price: 0,
          time: timeLabel,
          found: false,
        },
        ...prev.slice(0, 14),
      ]);
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setCameraError(null);
    try {
      await stopCamera();
      const html5QrCode = new Html5Qrcode('barcode-camera-reader');
      scannerRef.current = html5QrCode;
      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 260, height: 120 },
        },
        (decodedText) => {
          processBarcode(decodedText, 'camera');
        },
        () => {
          // Continuous frame scan misses are expected
        },
      );
      setCameraActive(true);
    } catch {
      setCameraActive(false);
      setCameraError(
        'تعذر فتح الكاميرا (تحقق من صلاحيات المتصفح أو استخدم جهاز المسح USB / الإدخال اليدوي بالأسفل).',
      );
    }
  }

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    processBarcode(manualCode, 'manual');
    inputRef.current?.focus();
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E4DF] pb-6 no-print">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#1B5E3C]">
            نظام الباركود والوصول السريع
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1817]">
            باركود المتجر (QR) وماسح الأصناف
          </h1>
          <p className="text-sm text-[#5E5A56] max-w-2xl">
            اطبع باركود المتجر ليفتحه الزبائن بكاميرا هواتفهم ويسجّلوا بياناتهم تلقائياً، أو امسح باركود أي عبوة لإضافتها الفورية إلى السلة.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCart}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1A1817] hover:bg-[#2C2927] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>مراجعة السلة ({cartCount})</span>
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#ECECE7] rounded-lg no-print">
        <button
          type="button"
          onClick={() => {
            void stopCamera();
            setMode('store_qr');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            mode === 'store_qr'
              ? 'bg-white text-[#1A1817] shadow-sm'
              : 'text-[#5E5A56] hover:text-[#1A1817]'
          }`}
        >
          <QrCode className="w-4 h-4 text-[#1B5E3C]" />
          <span>باركود المتجر للطباعة (QR)</span>
        </button>
        <button
          type="button"
          onClick={() => setMode('product_scan')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            mode === 'product_scan'
              ? 'bg-white text-[#1A1817] shadow-sm'
              : 'text-[#5E5A56] hover:text-[#1A1817]'
          }`}
        >
          <ScanBarcode className="w-4 h-4 text-[#1B5E3C]" />
          <span>مسح باركود المنتجات</span>
        </button>
      </div>

      {mode === 'store_qr' ? (
        <StoreQrPanel settings={settings} />
      ) : (
        <>
          {/* Main Split: Scanner + Live Log */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Camera + Manual Scanner Panel */}
        <section className="lg:col-span-7 bg-white border border-[#E5E4DF] rounded-xl p-5 sm:p-6 space-y-5">
          {/* Manual / USB Scanner Input */}
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <label
              htmlFor="barcode-input"
              className="block text-sm font-semibold text-[#1A1817]"
            >
              إدخال رقم الباركود أو قارئ الليزر (USB / Bluetooth)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#7A756F] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={inputRef}
                  id="barcode-input"
                  type="text"
                  dir="ltr"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="6291041500012"
                  className="w-full pr-10 pl-4 py-2.5 font-mono text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/30 focus:border-[#1B5E3C] text-left tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                إضافة
              </button>
            </div>
          </form>

          {/* Live Feedback */}
          {feedbackMessage && (
            <div
              className={`rounded-lg px-4 py-3 text-sm flex items-center justify-between gap-3 border ${
                feedbackError
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-[#1B5E3C]/8 text-[#154A2F] border-[#1B5E3C]/20'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                {!feedbackError && <Check className="w-4 h-4 shrink-0" />}
                {feedbackMessage}
              </span>
              {lastScannedProduct && !feedbackError && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="text-xs font-semibold underline hover:opacity-80 whitespace-nowrap cursor-pointer"
                >
                  فتح السلة
                </button>
              )}
            </div>
          )}

          {/* Camera Scanner Controls */}
          <div className="space-y-3 pt-2 border-t border-[#F0EFEA]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1A1817]">
                <ScanBarcode className="w-4 h-4 text-[#1B5E3C]" />
                <span>المسح المباشر بالكاميرا</span>
              </div>

              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E7E5E0] rounded-lg transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>تشغيل الكاميرا</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>إيقاف الكاميرا</span>
                </button>
              )}
            </div>

            <div className="relative overflow-hidden rounded-lg border border-[#E5E4DF] bg-[#1A1817]/5 min-h-[220px] flex items-center justify-center">
              <div id="barcode-camera-reader" className="w-full" />
              {!cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-6 text-[#6B6660]">
                  <ScanBarcode className="w-10 h-10 text-[#9B968F]" />
                  <p className="text-sm font-medium text-[#1A1817]">
                    الكاميرا متوقفة حالياً
                  </p>
                  <p className="text-xs max-w-xs">
                    اضغط «تشغيل الكاميرا» لمسح باركود المنتجات، أو اختر أي بطاقة باركود بالأسفل للتجربة الفورية.
                  </p>
                </div>
              )}
            </div>

            {cameraError && (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {cameraError}
              </p>
            )}
          </div>
        </section>

        {/* Session Scan Log */}
        <section className="lg:col-span-5 bg-white border border-[#E5E4DF] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#1A1817]">
              سجل المسح الأخير
            </h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="inline-flex items-center gap-1 text-xs text-[#6B6660] hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح السجل</span>
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#7A756F] space-y-1">
              <p>لم يتم مسح أي باركود بعد في هذه الجلسة.</p>
              <p className="text-xs">جرّب النقر على أي باركود من ورقة الملصقات بالأسفل.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F0EFEA] max-h-[360px] overflow-y-auto">
              {history.map((item) => (
                <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        item.found ? 'text-[#1A1817]' : 'text-rose-700'
                      }`}
                    >
                      {item.productName}
                    </p>
                    <p className="text-xs text-[#6B6660] font-mono tabular-nums" dir="ltr">
                      {item.barcode} · {item.time}
                    </p>
                  </div>
                  {item.found && (
                    <span className="font-mono text-xs font-semibold text-[#1B5E3C] whitespace-nowrap tabular-nums">
                      {formatIQD(item.price)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Printable Barcode Reference Sheet */}
      <section className="space-y-4 print-area">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1A1817]">
              دليل وملصقات الباركود لجميع الأصناف
            </h2>
            <p className="text-xs text-[#5E5A56]">
              اضغط على أي صنف لتجربة إضافته الفورية بالباركود، أو اطبع الملصقات للصقها على رفوف المحل والأكياس.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1A1817] bg-white border border-[#E5E4DF] hover:border-[#1A1817]/40 rounded-lg transition-colors cursor-pointer no-print"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>طباعة كل الملصقات</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => processBarcode(product.barcode, 'quick')}
              className="text-right bg-white border border-[#E5E4DF] hover:border-[#1B5E3C] rounded-xl p-4 transition-colors cursor-pointer flex flex-col gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-[#6B6660]">
                    {CATEGORY_LABELS[product.category]} · {product.weight}
                  </p>
                  <p className="font-display text-sm font-bold text-[#1A1817] truncate">
                    {product.name}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#1B5E3C] whitespace-nowrap tabular-nums">
                  {formatIQD(product.price)}
                </span>
              </div>
              <div className="bg-[#FAF9F6] border border-[#F0EFEA] rounded-lg py-2 px-3 flex items-center justify-center">
                <BarcodeSvg value={product.barcode} height={38} width={1.4} fontSize={11} />
              </div>
            </button>
          ))}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
