import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Link2, Printer } from 'lucide-react';
import { StoreSettings } from '../types';

type QrPrintLayout = 'poster' | 'sticker';

interface StoreQrPanelProps {
  settings: StoreSettings;
}

function getDefaultStoreQrUrl(): string {
  if (typeof window === 'undefined') return 'https://example.com/?qr=1';
  const base = `${window.location.origin}${window.location.pathname}`;
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}?qr=1`;
}

export function StoreQrPanel({ settings }: StoreQrPanelProps) {
  const [storeUrl, setStoreUrl] = useState<string>(getDefaultStoreQrUrl);
  const [layout, setLayout] = useState<QrPrintLayout>('poster');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const trimmed = storeUrl.trim();
    if (!trimmed) {
      setQrDataUrl('');
      setQrError('يرجى إدخال رابط المتجر لتوليد الباركود.');
      return;
    }

    let cancelled = false;
    setQrError(null);

    QRCode.toDataURL(trimmed, {
      width: 640,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#1A1817',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
          setQrError('تعذر توليد رمز QR لهذا الرابط. تأكد من كتابة الرابط بشكل صحيح.');
        }
      });

    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, trimmed, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#1A1817',
          light: '#FFFFFF',
        },
      }).catch(() => {
        // Handled by toDataURL error state
      });
    }

    return () => {
      cancelled = true;
    };
  }, [storeUrl]);

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(storeUrl.trim());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleDownloadPng() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `qr-${settings.shopName.replace(/\s+/g, '-') || 'store'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Controls Panel */}
      <section className="lg:col-span-5 bg-white border border-[#E5E4DF] rounded-xl p-5 sm:p-6 space-y-5 no-print">
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold text-[#1A1817]">
            باركود المتجر للزبائن (QR)
          </h2>
          <p className="text-xs text-[#5E5A56] leading-relaxed">
            اطبع هذا الباركود وضعه على طاولة المحل أو على أكياس الطلبات. عند مسحه بكاميرا هاتف الزبون، يفتح المتجر مباشرة ليسجّل اسمه ورقم هاتفه وموقعه ويبدأ حساب عدد مرات شرائه تلقائياً.
          </p>
        </div>

        {/* Store URL Input */}
        <div className="space-y-2">
          <label
            htmlFor="store-qr-url"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#1A1817]"
          >
            <Link2 className="w-3.5 h-3.5 text-[#1B5E3C]" />
            <span>الرابط الذي يفتحه الباركود</span>
          </label>
          <input
            id="store-qr-url"
            type="url"
            dir="ltr"
            value={storeUrl}
            onChange={(e) => setStoreUrl(e.target.value)}
            placeholder="https://your-store-url.com/?qr=1"
            className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg text-left focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
          />
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B6660]">
            <span>الوسم <code className="font-mono">?qr=1</code> يُظهر رسالة ترحيب للزبون لتسجيل بياناته.</span>
            <button
              type="button"
              onClick={() => setStoreUrl(getDefaultStoreQrUrl())}
              className="text-[#1B5E3C] font-medium hover:underline whitespace-nowrap cursor-pointer"
            >
              إعادة ضبط
            </button>
          </div>
          {qrError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
              {qrError}
            </p>
          )}
        </div>

        {/* Layout Selector */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#1A1817]">
            شكل الطباعة
          </span>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#ECECE7] rounded-lg">
            <button
              type="button"
              onClick={() => setLayout('poster')}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                layout === 'poster'
                  ? 'bg-white text-[#1A1817] shadow-sm'
                  : 'text-[#5E5A56] hover:text-[#1A1817]'
              }`}
            >
              بوستر طاولة المحل
            </button>
            <button
              type="button"
              onClick={() => setLayout('sticker')}
              className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                layout === 'sticker'
                  ? 'bg-white text-[#1A1817] shadow-sm'
                  : 'text-[#5E5A56] hover:text-[#1A1817]'
              }`}
            >
              ملصق الأكياس
            </button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F0EFEA]">
          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الباركود</span>
          </button>

          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E7E5E0] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تحميل PNG</span>
          </button>

          <button
            type="button"
            onClick={handleCopyUrl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E7E5E0] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#1B5E3C]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'تم النسخ' : 'نسخ الرابط'}</span>
          </button>
        </div>

        <a
          href={storeUrl.trim() || '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B5E3C] hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>تجربة فتح الرابط كما يراه الزبون</span>
        </a>
      </section>

      {/* Printable Preview Card */}
      <section className="lg:col-span-7 flex justify-center print-area">
        {layout === 'poster' ? (
          <div className="w-full max-w-md bg-white border border-[#E5E4DF] rounded-2xl p-8 sm:p-10 text-center space-y-6 shadow-sm">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#1B5E3C]">
                حب ومكسرات · شامية طازجة · جبس ومقرمشات
              </p>
              <h3 className="font-display text-3xl font-extrabold text-[#1A1817]">
                {settings.shopName}
              </h3>
            </div>

            <div className="inline-flex flex-col items-center justify-center p-4 bg-white border-2 border-[#1A1817] rounded-xl">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`رمز QR لفتح متجر ${settings.shopName}`}
                  className="w-56 h-56 sm:w-64 sm:h-64 block"
                />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-xs text-[#7A756F] bg-[#F7F7F5]">
                  أدخل رابطاً صالحاً
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <p className="font-display text-lg font-bold text-[#1A1817]">
                امسح الباركود بكاميرا هاتفك
              </p>
              <p className="text-xs text-[#5E5A56] leading-relaxed max-w-xs mx-auto">
                تصفح الأصناف، سجّل معلوماتك وعنوانك الدقيق، واطلب التوصيل مباشرة مع حفظ سجل طلباتك ومزايا الزبائن الدائمين.
              </p>
            </div>

            <div className="pt-4 border-t border-[#ECECE8] space-y-1 text-xs text-[#5E5A56]">
              <p>{settings.shopAddress}</p>
              {settings.shopPhone && (
                <p className="font-mono font-semibold text-[#1A1817] tabular-nums" dir="ltr">
                  {settings.shopPhone}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="bg-white border border-[#1A1817]/25 border-dashed rounded-xl p-4 text-center space-y-2.5"
              >
                <p className="font-display text-sm font-bold text-[#1A1817] truncate">
                  {settings.shopName}
                </p>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`ملصق QR متجر ${settings.shopName}`}
                    className="w-28 h-28 mx-auto block"
                  />
                )}
                <p className="text-[11px] font-semibold text-[#1B5E3C]">
                  امسح للطلب المباشر
                </p>
                {settings.shopPhone && (
                  <p className="font-mono text-[11px] text-[#5E5A56] tabular-nums" dir="ltr">
                    {settings.shopPhone}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
