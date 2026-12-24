import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  History,
  LogIn,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Printer,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BAGHDAD_DISTRICTS,
  formatIQD,
  getLoyaltyLabel,
} from '../data/catalog';
import {
  CartItem,
  CustomerProfile,
  Order,
  StoreSettings,
} from '../types';
import { buildGoogleMapsLink, calculateDeliveryCost } from '../utils/delivery';
import { BarcodeSvg } from './BarcodeSvg';
import { LocationPickerMap } from './LocationPickerMap';

type DrawerStep = 'cart' | 'delivery' | 'summary' | 'receipt';

export interface CheckoutFormState {
  customerName: string;
  customerPhone: string;
  district: string;
  landmark: string;
  deliveryNotes: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
}

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  settings: StoreSettings;
  user: User | null;
  onSignIn: () => Promise<void>;
  savedCustomerProfile: CustomerProfile | null;
  prefillData: Partial<CheckoutFormState> | null;
  onClearPrefill: () => void;
  onLookupCustomerByPhone: (phone: string) => CustomerProfile | null;
  onSubmitOrder: (payload: {
    form: CheckoutFormState;
    distanceKm: number;
    subtotal: number;
    deliveryFee: number;
    discount: number;
    total: number;
    previousPurchases: number;
  }) => Promise<Order>;
  onOpenBarcodeScanner: () => void;
}

export function CartCheckoutDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  settings,
  user,
  onSignIn,
  savedCustomerProfile,
  prefillData,
  onClearPrefill,
  onLookupCustomerByPhone,
  onSubmitOrder,
  onOpenBarcodeScanner,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const [form, setForm] = useState<CheckoutFormState>({
    customerName: '',
    customerPhone: '',
    district: BAGHDAD_DISTRICTS[0].name,
    landmark: '',
    deliveryNotes: '',
    lat: BAGHDAD_DISTRICTS[0].lat,
    lng: BAGHDAD_DISTRICTS[0].lng,
    accuracyMeters: 250,
  });

  // Pre-fill when admin clicks "New order for this customer" or user signs in
  useEffect(() => {
    if (!open) return;
    if (prefillData) {
      setForm((prev) => ({
        ...prev,
        ...prefillData,
      }));
      onClearPrefill();
      return;
    }
    if (user && !form.customerName && savedCustomerProfile) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || savedCustomerProfile.name,
        customerPhone: prev.customerPhone || savedCustomerProfile.phone,
        district: savedCustomerProfile.savedDistrict || prev.district,
        landmark: prev.landmark || savedCustomerProfile.savedLandmark,
        deliveryNotes: prev.deliveryNotes || savedCustomerProfile.savedNotes,
        lat: savedCustomerProfile.savedLat || prev.lat,
        lng: savedCustomerProfile.savedLng || prev.lng,
        accuracyMeters: savedCustomerProfile.savedAccuracyMeters || prev.accuracyMeters,
      }));
    } else if (user && !form.customerName && user.displayName) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || user.displayName || '',
      }));
    }
  }, [open, prefillData, user, savedCustomerProfile]);

  // Reset receipt step if user re-opens cart with new items
  useEffect(() => {
    if (open && step === 'receipt' && cart.length > 0) {
      setStep('cart');
      setConfirmedOrder(null);
    }
  }, [open, cart.length]);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const delivery = calculateDeliveryCost(settings, form.lat, form.lng, subtotal);
  const discount = delivery.isFreeDelivery ? delivery.baseDeliveryFee : 0;
  const grandTotal = subtotal + delivery.deliveryFee;

  // Determine matched returning customer (from signed-in profile OR phone lookup)
  const phoneMatchedCustomer = form.customerPhone.trim().length >= 6
    ? onLookupCustomerByPhone(form.customerPhone)
    : null;
  const activeCustomerRecord = phoneMatchedCustomer || savedCustomerProfile;
  const previousPurchases = activeCustomerRecord?.purchaseCount || 0;
  const nextPurchaseNumber = previousPurchases + 1;

  const freeProgressPct = settings.freeDeliveryThreshold > 0
    ? Math.min(100, Math.round((subtotal / settings.freeDeliveryThreshold) * 100))
    : 0;

  function applySavedAddress(profile: CustomerProfile) {
    setForm({
      customerName: profile.name || form.customerName,
      customerPhone: profile.phone || form.customerPhone,
      district: profile.savedDistrict || form.district,
      landmark: profile.savedLandmark || '',
      deliveryNotes: profile.savedNotes || '',
      lat: profile.savedLat || form.lat,
      lng: profile.savedLng || form.lng,
      accuracyMeters: profile.savedAccuracyMeters || 50,
    });
    setErrorMsg(null);
  }

  function handleProceedToSummary() {
    setErrorMsg(null);
    if (form.customerName.trim().length < 2) {
      setErrorMsg('يرجى كتابة اسم الزبون الكامل.');
      return;
    }
    if (form.customerPhone.trim().length < 6) {
      setErrorMsg('يرجى كتابة رقم هاتف صحيح للتواصل مع المندوب.');
      return;
    }
    if (form.district.trim().length < 2) {
      setErrorMsg('يرجى اختيار المنطقة أو الحي.');
      return;
    }
    setStep('summary');
  }

  async function handleConfirmOrder() {
    if (!user) {
      setErrorMsg('يرجى تسجيل الدخول بحساب Google لحفظ الطلب وتتبع عدد مرات الشراء.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const order = await onSubmitOrder({
        form,
        distanceKm: delivery.distanceKm,
        subtotal,
        deliveryFee: delivery.deliveryFee,
        discount,
        total: grandTotal,
        previousPurchases,
      });
      setConfirmedOrder(order);
      onClearCart();
      setStep('receipt');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1A1817]/45 backdrop-blur-[2px] flex justify-start"
      onClick={onClose}
    >
      <aside
        className="relative w-full max-w-xl bg-white h-full shadow-2xl border-l border-[#E5E4DF] flex flex-col print-area"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E5E4DF] no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {step === 'delivery' || step === 'summary' ? (
              <button
                type="button"
                onClick={() => setStep(step === 'summary' ? 'delivery' : 'cart')}
                aria-label="رجوع"
                className="p-1.5 text-[#5E5A56] hover:text-[#1A1817] rounded-md cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <ShoppingBag className="w-5 h-5 text-[#1B5E3C] shrink-0" />
            )}
            <h2 className="font-display text-lg font-bold text-[#1A1817] truncate">
              {step === 'cart' && `سلة التسوق (${itemCount})`}
              {step === 'delivery' && 'بيانات التوصيل والموقع الدقيق'}
              {step === 'summary' && 'ملخص الطلب الكامل قبل التأكيد'}
              {step === 'receipt' && 'تم تأكيد الطلب بنجاح'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="p-1.5 text-[#5E5A56] hover:text-[#1A1817] rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean Step Indicator */}
        {step !== 'receipt' && cart.length > 0 && (
          <div className="px-5 py-2.5 bg-[#FAF9F6] border-b border-[#ECECE8] flex items-center justify-between text-xs no-print">
            <span className={step === 'cart' ? 'font-bold text-[#1B5E3C]' : 'text-[#6B6660]'}>
              1. السلة
            </span>
            <span aria-hidden="true" className="text-[#C7C5BE]">/</span>
            <span className={step === 'delivery' ? 'font-bold text-[#1B5E3C]' : 'text-[#6B6660]'}>
              2. الموقع والتوصيل
            </span>
            <span aria-hidden="true" className="text-[#C7C5BE]">/</span>
            <span className={step === 'summary' ? 'font-bold text-[#1B5E3C]' : 'text-[#6B6660]'}>
              3. ملخص وتأكيد
            </span>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Empty Cart State */}
          {step === 'cart' && cart.length === 0 && (
            <div className="py-16 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#F2F1EE] flex items-center justify-center text-[#7A756F]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-[#1A1817]">
                  السلة فارغة حالياً
                </h3>
                <p className="text-sm text-[#5E5A56] max-w-xs mx-auto">
                  أضف أصناف الحب والشامية والجبس من المتجر أو استخدم ماسح الباركود للإضافة السريعة.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg cursor-pointer"
                >
                  تصفح المنتجات
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBarcodeScanner();
                  }}
                  className="px-4 py-2 text-sm font-medium text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                >
                  فتح ماسح الباركود
                </button>
              </div>
            </div>
          )}

          {/* STEP 1: CART ITEMS */}
          {step === 'cart' && cart.length > 0 && (
            <>
              {/* Free Delivery Progress */}
              {settings.freeDeliveryThreshold > 0 && (
                <div className="bg-[#FAF9F6] border border-[#E5E4DF] rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1A1817]">
                      {delivery.isFreeDelivery
                        ? 'مبارك، حصلت على توصيل مجاني لهذا الطلب.'
                        : `أضف ${formatIQD(delivery.remainingForFree)} للحصول على توصيل مجاني`}
                    </span>
                    <span className="font-mono text-[#5E5A56] tabular-nums">
                      {freeProgressPct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#E5E4DF] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1B5E3C] transition-transform duration-300 origin-right"
                      style={{ transform: `scaleX(${freeProgressPct / 100})` }}
                    />
                  </div>
                </div>
              )}

              <ul className="divide-y divide-[#ECECE8]">
                {cart.map((item) => (
                  <li key={item.productId} className="py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h4 className="font-display text-sm font-bold text-[#1A1817]">
                        {item.name}
                      </h4>
                      <p className="text-xs text-[#6B6660] tabular-nums">
                        {item.weight} · {formatIQD(item.price)} للعبوة ·{' '}
                        <span className="font-mono" dir="ltr">{item.barcode}</span>
                      </p>
                      <div className="flex items-center gap-3 pt-1">
                        <div className="inline-flex items-center border border-[#DFDED8] rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, -1)}
                            aria-label="تقليل"
                            className="w-7 h-7 inline-flex items-center justify-center text-[#1A1817] hover:bg-[#F2F1EE] cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="min-w-[26px] text-center font-mono text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 1)}
                            aria-label="زيادة"
                            className="w-7 h-7 inline-flex items-center justify-center text-[#1A1817] hover:bg-[#F2F1EE] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId)}
                          className="inline-flex items-center gap-1 text-xs text-[#7A756F] hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      </div>
                    </div>

                    <p className="font-mono text-sm font-semibold text-[#1A1817] whitespace-nowrap tabular-nums">
                      {formatIQD(item.price * item.quantity)}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}

          {/* STEP 2: DELIVERY & EXACT LOCATION */}
          {step === 'delivery' && (
            <div className="space-y-5">
              {/* Saved Customer History Recognition */}
              {activeCustomerRecord && (
                <div className="bg-[#1B5E3C]/8 border border-[#1B5E3C]/20 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#154A2F]">
                        <History className="w-3.5 h-3.5" />
                        <span>{getLoyaltyLabel(activeCustomerRecord.purchaseCount)} · سجل شراء معروف</span>
                      </p>
                      <p className="text-xs text-[#1A1817] leading-relaxed tabular-nums">
                        اشترى هذا الزبون <strong>{activeCustomerRecord.purchaseCount}</strong> مرة سابقة بإجمالي{' '}
                        <strong>{formatIQD(activeCustomerRecord.totalSpent)}</strong>.
                      </p>
                    </div>
                  </div>
                  {activeCustomerRecord.savedLat !== 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1B5E3C]/15">
                      <span className="text-[11px] text-[#154A2F] truncate">
                        العنوان المحفوظ: {activeCustomerRecord.savedDistrict}
                        {activeCustomerRecord.savedLandmark ? ` — ${activeCustomerRecord.savedLandmark}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => applySavedAddress(activeCustomerRecord)}
                        className="px-2.5 py-1 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-md cursor-pointer whitespace-nowrap"
                      >
                        استخدام العنوان المحفوظ
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Customer Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1A1817]">
                    اسم الزبون الكامل *
                  </label>
                  <input
                    type="text"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    placeholder="مثال: علي حسن كريم"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1A1817]">
                    رقم الهاتف *
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                    placeholder="0770 000 0000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C] text-left tabular-nums"
                  />
                </div>
              </div>

              {/* Exact Interactive Location Map */}
              <div className="space-y-2 pt-2 border-t border-[#ECECE8]">
                <h3 className="font-display text-sm font-bold text-[#1A1817]">
                  تحديد موقع التوصيل بدقة على الخريطة
                </h3>
                <LocationPickerMap
                  compact
                  shopLat={settings.shopLat}
                  shopLng={settings.shopLng}
                  shopName={settings.shopName}
                  lat={form.lat}
                  lng={form.lng}
                  accuracyMeters={form.accuracyMeters}
                  distanceKm={delivery.distanceKm}
                  district={form.district}
                  onLocationChange={(coords) =>
                    setForm((prev) => ({
                      ...prev,
                      lat: coords.lat,
                      lng: coords.lng,
                      accuracyMeters: coords.accuracyMeters,
                      district: coords.district || prev.district,
                    }))
                  }
                />
              </div>

              {/* District, Landmark, Notes */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1A1817]">
                    اسم المنطقة / الحي *
                  </label>
                  <input
                    type="text"
                    value={form.district}
                    onChange={(e) => setForm({ ...form, district: e.target.value })}
                    placeholder="الكرادة داخل، محلة 903..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1A1817]">
                    أقرب نقطة دالة / رقم الزقاق والدار
                  </label>
                  <input
                    type="text"
                    value={form.landmark}
                    onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                    placeholder="مقابل صيدلية النور، عمارة 14، الطابق الثاني"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#1A1817]">
                    ملاحظات إضافية للمندوب (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    value={form.deliveryNotes}
                    onChange={(e) => setForm({ ...form, deliveryNotes: e.target.value })}
                    placeholder="مثال: الاتصال قبل الوصول بخمس دقائق، زيادة الملح في الحب الأبيض..."
                    className="w-full px-3.5 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
                  />
                </div>
              </div>

              {/* Transparent Live Delivery Fee Calculation */}
              <div className="bg-[#FAF9F6] border border-[#E5E4DF] rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1A1817]">تفاصيل احتساب تكلفة التوصيل</span>
                  <span className="text-[#1B5E3C] font-semibold tabular-nums">
                    الوقت المتوقع: {delivery.estimatedMinutes} دقيقة
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#5E5A56] tabular-nums">
                  <span>المسافة التقريبية عبر الطرق ({settings.roadFactor}×)</span>
                  <span className="font-mono text-[#1A1817]">{delivery.distanceKm.toFixed(1)} كم</span>
                </div>
                <div className="flex items-center justify-between text-[#5E5A56]">
                  <span>الشريحة المطبقة</span>
                  <span>{delivery.tierLabel}</span>
                </div>
                <div className="flex items-center justify-between text-[#1A1817] font-semibold pt-2 border-t border-[#E5E4DF] tabular-nums">
                  <span>أجرة التوصيل</span>
                  <span className="font-mono text-[#1B5E3C]">
                    {delivery.isFreeDelivery ? 'مجاني (تجاوز الحد)' : formatIQD(delivery.deliveryFee)}
                  </span>
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}
            </div>
          )}

          {/* STEP 3: FULL PRE-CONFIRMATION ORDER SUMMARY */}
          {step === 'summary' && (
            <div className="space-y-5">
              {/* Customer & Purchase Count Block */}
              <section className="bg-[#FAF9F6] border border-[#E5E4DF] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#1A1817]">
                    بيانات الزبون وتاريخ الشراء
                  </h3>
                  <button
                    type="button"
                    onClick={() => setStep('delivery')}
                    className="text-xs font-medium text-[#1B5E3C] hover:underline cursor-pointer"
                  >
                    تعديل
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-xs">
                  <span className="text-[#6B6660]">الاسم</span>
                  <span className="font-semibold text-[#1A1817]">{form.customerName}</span>
                  <span className="text-[#6B6660]">الهاتف</span>
                  <span className="font-mono text-[#1A1817] tabular-nums" dir="ltr">
                    {form.customerPhone}
                  </span>
                  <span className="text-[#6B6660]">عدد مرات الشراء</span>
                  <span className="font-semibold text-[#1B5E3C] tabular-nums">
                    {previousPurchases > 0
                      ? `${previousPurchases} سابقة (هذا الطلب رقم ${nextPurchaseNumber})`
                      : 'الطلب الأول لهذا الزبون'}
                  </span>
                </div>
              </section>

              {/* Exact Location & Delivery Summary */}
              <section className="bg-[#FAF9F6] border border-[#E5E4DF] rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#1A1817]">
                    موقع التوصيل الدقيق
                  </h3>
                  <a
                    href={buildGoogleMapsLink(form.lat, form.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#1B5E3C] hover:underline"
                  >
                    <span>فتح الدبوس</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="space-y-1 text-xs text-[#5E5A56]">
                  <p className="text-[#1A1817] font-semibold">
                    {form.district}
                    {form.landmark ? ` — ${form.landmark}` : ''}
                  </p>
                  <p className="inline-flex items-center gap-1.5 font-mono tabular-nums" dir="ltr">
                    <MapPin className="w-3.5 h-3.5 text-[#1B5E3C]" />
                    {form.lat.toFixed(5)}, {form.lng.toFixed(5)}
                  </p>
                  <p className="flex items-center gap-2 tabular-nums">
                    <Navigation className="w-3.5 h-3.5 text-[#1B5E3C]" />
                    <span>المسافة: {delivery.distanceKm.toFixed(1)} كم · {delivery.tierLabel} · ~{delivery.estimatedMinutes} دقيقة</span>
                  </p>
                  {form.deliveryNotes && (
                    <p className="pt-1 text-[#1A1817]">ملاحظات: {form.deliveryNotes}</p>
                  )}
                </div>
              </section>

              {/* Itemized Products */}
              <section className="border border-[#E5E4DF] rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E5E4DF] text-xs font-bold text-[#1A1817]">
                  الأصناف المطلوبة ({itemCount} عبوة)
                </div>
                <ul className="divide-y divide-[#F0EFEA] px-4">
                  {cart.map((item) => (
                    <li key={item.productId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1A1817] truncate">
                          {item.name} × {item.quantity}
                        </p>
                        <p className="text-[11px] text-[#7A756F] font-mono tabular-nums" dir="ltr">
                          {item.barcode} · {formatIQD(item.price)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[#1A1817] whitespace-nowrap tabular-nums">
                        {formatIQD(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Payment Note + Sign-in gate */}
              <div className="text-xs text-[#5E5A56] bg-[#FAF9F6] border border-[#E5E4DF] rounded-lg px-3.5 py-2.5">
                طريقة الدفع: <strong className="text-[#1A1817]">نقداً عند الاستلام (COD)</strong> — وسيتم حفظ عنوانك الدقيق لتسهيل طلباتك القادمة تلقائياً.
              </div>

              {!user && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2.5">
                  <p className="text-xs text-amber-900 leading-relaxed font-medium">
                    سجّل دخولك بحساب Google لتثبيت الطلب في قاعدة البيانات وحساب عدد مرات شرائك وحفظ عنوانك بأمان.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#1A1817] hover:bg-[#2C2927] rounded-lg cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>تسجيل الدخول بحساب Google</span>
                  </button>
                </div>
              )}

              {errorMsg && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}
            </div>
          )}

          {/* STEP 4: ORDER RECEIPT */}
          {step === 'receipt' && confirmedOrder && (
            <div className="space-y-5 text-center py-2">
              <div className="space-y-2">
                <CheckCircle2 className="w-12 h-12 text-[#1B5E3C] mx-auto" />
                <h3 className="font-display text-2xl font-bold text-[#1A1817]">
                  تم استلام طلبك بنجاح
                </h3>
                <p className="text-xs text-[#5E5A56] tabular-nums">
                  رقم الطلب <span className="font-mono font-bold text-[#1A1817]">{confirmedOrder.orderNumber}</span> · الطلب رقم{' '}
                  <strong className="text-[#1B5E3C]">{confirmedOrder.customerPurchaseNumber}</strong> للزبون {confirmedOrder.customerName}
                </p>
              </div>

              {/* Scannable Order Barcode */}
              <div className="bg-[#FAF9F6] border border-[#E5E4DF] rounded-xl p-4 flex flex-col items-center gap-1">
                <span className="text-[11px] text-[#6B6660]">باركود الفاتورة للمندوب</span>
                <BarcodeSvg value={confirmedOrder.orderBarcode} height={54} width={1.8} fontSize={12} />
              </div>

              {/* Summary Breakdown */}
              <div className="text-right bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6B6660]">الموقع الدقيق</span>
                  <span className="font-semibold text-[#1A1817]">
                    {confirmedOrder.district} ({confirmedOrder.distanceKm.toFixed(1)} كم)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B6660]">قيمة الأصناف</span>
                  <span className="font-mono tabular-nums">{formatIQD(confirmedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B6660]">أجرة التوصيل</span>
                  <span className="font-mono tabular-nums">
                    {confirmedOrder.deliveryFee === 0 ? 'مجاني' : formatIQD(confirmedOrder.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#ECECE8] text-sm font-bold text-[#1A1817]">
                  <span>المجموع الكلي</span>
                  <span className="font-mono text-[#1B5E3C] tabular-nums">
                    {formatIQD(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 no-print">
                <a
                  href={buildGoogleMapsLink(confirmedOrder.lat, confirmedOrder.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E7E5E0] rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح موقع التوصيل في الخرائط</span>
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة الفاتورة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep('cart');
                    setConfirmedOrder(null);
                    onClose();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg cursor-pointer"
                >
                  العودة للمتجر
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Totals & Primary CTA */}
        {step !== 'receipt' && cart.length > 0 && (
          <div className="px-5 py-4 bg-white border-t border-[#E5E4DF] space-y-3 no-print">
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[#5E5A56] tabular-nums">
                <span>مجموع المنتجات ({itemCount})</span>
                <span className="font-mono text-[#1A1817]">{formatIQD(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#5E5A56] tabular-nums">
                <span>تكلفة التوصيل ({delivery.distanceKm.toFixed(1)} كم)</span>
                <span className="font-mono text-[#1A1817]">
                  {delivery.isFreeDelivery ? 'مجاني' : formatIQD(delivery.deliveryFee)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#ECECE8] text-sm font-bold text-[#1A1817] tabular-nums">
                <span>الإجمالي النهائي</span>
                <span className="font-mono text-[#1B5E3C]">{formatIQD(grandTotal)}</span>
              </div>
            </div>

            {step === 'cart' && (
              <button
                type="button"
                onClick={() => setStep('delivery')}
                className="w-full py-3 px-4 text-sm font-bold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg transition-colors cursor-pointer"
              >
                متابعة لتحديد الموقع وحساب التوصيل
              </button>
            )}

            {step === 'delivery' && (
              <button
                type="button"
                onClick={handleProceedToSummary}
                className="w-full py-3 px-4 text-sm font-bold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg transition-colors cursor-pointer"
              >
                عرض ملخص الطلب الكامل قبل التأكيد
              </button>
            )}

            {step === 'summary' && (
              <button
                type="button"
                disabled={submitting || !user}
                onClick={handleConfirmOrder}
                className="w-full py-3 px-4 text-sm font-bold text-white bg-[#1B5E3C] hover:bg-[#154A2F] disabled:bg-[#A6A29B] rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'جاري حفظ الطلب...' : `تأكيد الطلب (${formatIQD(grandTotal)})`}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
