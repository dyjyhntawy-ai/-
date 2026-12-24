import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  LogIn,
  MapPin,
  Save,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BAGHDAD_DISTRICTS,
  formatDateArabic,
  formatIQD,
  getLoyaltyLabel,
  ORDER_STATUS_META,
} from '../data/catalog';
import { CustomerProfile, Order, StoreSettings } from '../types';
import { buildGoogleMapsLink, calculateDeliveryCost } from '../utils/delivery';
import { LocationPickerMap } from './LocationPickerMap';

interface CustomersViewProps {
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  customers: CustomerProfile[];
  orders: Order[];
  settings: StoreSettings;
  savedCustomerProfile: CustomerProfile | null;
  onSaveOwnAddress: (payload: {
    name: string;
    phone: string;
    district: string;
    landmark: string;
    notes: string;
    lat: number;
    lng: number;
    accuracyMeters: number;
    distanceKm: number;
  }) => Promise<void>;
  onStartOrderForCustomer: (customer: CustomerProfile) => void;
}

export function CustomersView({
  user,
  isAdmin,
  onSignIn,
  customers,
  orders,
  settings,
  savedCustomerProfile,
  onSaveOwnAddress,
  onStartOrderForCustomer,
}: CustomersViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedUid, setExpandedUid] = useState<string | null>(null);

  // Own address editor state (for signed-in customer)
  const [editingOwn, setEditingOwn] = useState(false);
  const [ownDraft, setOwnDraft] = useState({
    name: savedCustomerProfile?.name || user?.displayName || '',
    phone: savedCustomerProfile?.phone || '',
    district: savedCustomerProfile?.savedDistrict || BAGHDAD_DISTRICTS[0].name,
    landmark: savedCustomerProfile?.savedLandmark || '',
    notes: savedCustomerProfile?.savedNotes || '',
    lat: savedCustomerProfile?.savedLat || BAGHDAD_DISTRICTS[0].lat,
    lng: savedCustomerProfile?.savedLng || BAGHDAD_DISTRICTS[0].lng,
    accuracyMeters: savedCustomerProfile?.savedAccuracyMeters || 250,
  });
  const [savingOwn, setSavingOwn] = useState(false);
  const [ownSavedMsg, setOwnSavedMsg] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#1A1817]">
            سجل الزبائن وعدد مرات الشراء
          </h1>
          <p className="text-sm text-[#5E5A56] leading-relaxed">
            سجّل دخولك بحساب Google لتتبع عدد مرات شرائك وحفظ عنوانك بدقة لتسهيل الطلبات المستقبلية، أو لاستعراض سجل جميع الزبائن (للمالك).
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>تسجيل الدخول بحساب Google</span>
          </button>
        </div>
      </div>
    );
  }

  // Non-admin view: Personal purchase history + saved exact address editor
  if (!isAdmin) {
    const myDelivery = calculateDeliveryCost(settings, ownDraft.lat, ownDraft.lng, 0);
    const myOrdersCount = savedCustomerProfile?.purchaseCount || orders.length;
    const myTotalSpent =
      savedCustomerProfile?.totalSpent ||
      orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);

    async function handleSaveOwn(e: React.FormEvent) {
      e.preventDefault();
      setSavingOwn(true);
      setOwnSavedMsg(null);
      try {
        await onSaveOwnAddress({
          ...ownDraft,
          distanceKm: myDelivery.distanceKm,
        });
        setOwnSavedMsg('تم حفظ عنوانك الدقيق بنجاح لتسهيل طلباتك القادمة.');
        setEditingOwn(false);
      } finally {
        setSavingOwn(false);
      }
    }

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="border-b border-[#E5E4DF] pb-5 space-y-1">
          <p className="text-xs font-medium text-[#1B5E3C]">
            {getLoyaltyLabel(myOrdersCount)}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1817]">
            سجل مشترياتي وعنوان التوصيل المحفوظ
          </h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#6B6660]">عدد مرات الشراء السابقة</p>
            <p className="font-mono text-2xl font-bold text-[#1B5E3C] tabular-nums">
              {myOrdersCount}
            </p>
          </div>
          <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#6B6660]">إجمالي المشتريات</p>
            <p className="font-mono text-2xl font-bold text-[#1A1817] tabular-nums">
              {formatIQD(myTotalSpent)}
            </p>
          </div>
          <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
            <p className="text-xs text-[#6B6660]">كلفة التوصيل لعنوانك المحفوظ</p>
            <p className="font-mono text-2xl font-bold text-[#1A1817] tabular-nums">
              {formatIQD(myDelivery.baseDeliveryFee)}
            </p>
          </div>
        </div>

        {/* Saved Address Card */}
        <section className="bg-white border border-[#E5E4DF] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1A1817]">
                عنوان التوصيل المحفوظ
              </h2>
              <p className="text-xs text-[#5E5A56]">
                يُستخدم تلقائياً عند الطلب لتوفير الوقت وحساب كلفة التوصيل بدقة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOwnDraft({
                  name: savedCustomerProfile?.name || user.displayName || '',
                  phone: savedCustomerProfile?.phone || '',
                  district: savedCustomerProfile?.savedDistrict || BAGHDAD_DISTRICTS[0].name,
                  landmark: savedCustomerProfile?.savedLandmark || '',
                  notes: savedCustomerProfile?.savedNotes || '',
                  lat: savedCustomerProfile?.savedLat || BAGHDAD_DISTRICTS[0].lat,
                  lng: savedCustomerProfile?.savedLng || BAGHDAD_DISTRICTS[0].lng,
                  accuracyMeters: savedCustomerProfile?.savedAccuracyMeters || 250,
                });
                setEditingOwn(!editingOwn);
              }}
              className="px-3.5 py-2 text-xs font-semibold text-[#1A1817] bg-[#F2F1EE] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
            >
              {editingOwn ? 'إلغاء' : 'تحديث العنوان'}
            </button>
          </div>

          {ownSavedMsg && (
            <p className="text-xs text-[#1B5E3C] bg-[#1B5E3C]/8 rounded-lg px-3 py-2">
              {ownSavedMsg}
            </p>
          )}

          {!editingOwn ? (
            savedCustomerProfile ? (
              <div className="space-y-2 text-sm text-[#1A1817]">
                <p className="font-semibold">
                  {savedCustomerProfile.savedDistrict}
                  {savedCustomerProfile.savedLandmark ? ` — ${savedCustomerProfile.savedLandmark}` : ''}
                </p>
                <p className="text-xs text-[#5E5A56] inline-flex items-center gap-2 tabular-nums">
                  <MapPin className="w-3.5 h-3.5 text-[#1B5E3C]" />
                  <span>المسافة: {savedCustomerProfile.savedDistanceKm.toFixed(1)} كم</span>
                  <span aria-hidden="true">·</span>
                  <a
                    href={buildGoogleMapsLink(
                      savedCustomerProfile.savedLat,
                      savedCustomerProfile.savedLng,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#1B5E3C] hover:underline"
                  >
                    <span>فتح في الخرائط</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#6B6660]">
                لم تقم بحفظ عنوان بعد. اضغط «تحديث العنوان» لتثبيت موقعك على الخريطة.
              </p>
            )
          ) : (
            <form onSubmit={handleSaveOwn} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="text"
                  placeholder="الاسم الكامل"
                  value={ownDraft.name}
                  onChange={(e) => setOwnDraft({ ...ownDraft, name: e.target.value })}
                  className="px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg"
                />
                <input
                  required
                  type="tel"
                  dir="ltr"
                  placeholder="0770 000 0000"
                  value={ownDraft.phone}
                  onChange={(e) => setOwnDraft({ ...ownDraft, phone: e.target.value })}
                  className="px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg text-left"
                />
              </div>

              <LocationPickerMap
                compact
                shopLat={settings.shopLat}
                shopLng={settings.shopLng}
                shopName={settings.shopName}
                lat={ownDraft.lat}
                lng={ownDraft.lng}
                accuracyMeters={ownDraft.accuracyMeters}
                distanceKm={myDelivery.distanceKm}
                district={ownDraft.district}
                onLocationChange={(c) =>
                  setOwnDraft((p) => ({
                    ...p,
                    lat: c.lat,
                    lng: c.lng,
                    accuracyMeters: c.accuracyMeters,
                    district: c.district || p.district,
                  }))
                }
              />

              <input
                type="text"
                placeholder="أقرب نقطة دالة / رقم الدار"
                value={ownDraft.landmark}
                onChange={(e) => setOwnDraft({ ...ownDraft, landmark: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg"
              />

              <button
                type="submit"
                disabled={savingOwn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingOwn ? 'جاري الحفظ...' : 'حفظ العنوان'}</span>
              </button>
            </form>
          )}
        </section>
      </div>
    );
  }

  // ADMIN VIEW: Full Customer Purchase Count & Saved Location Registry
  const filteredCustomers = customers.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      c.savedDistrict.toLowerCase().includes(q) ||
      c.savedLandmark.toLowerCase().includes(q)
    );
  });

  const repeatCustomersCount = customers.filter((c) => c.purchaseCount >= 2).length;
  const totalPurchases = customers.reduce((s, c) => s + c.purchaseCount, 0);
  const totalCustomersSpend = customers.reduce((s, c) => s + c.totalSpent, 0);
  const avgOrderVal = totalPurchases > 0 ? totalCustomersSpend / totalPurchases : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E4DF] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#1B5E3C]">
            تتبع الولاء والعناوين الدقيقة
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1817]">
            سجل الزبائن وعدد مرات الشراء
          </h1>
          <p className="text-sm text-[#5E5A56] max-w-2xl">
            اعرف بالضبط كم مرة اشترى كل زبون، وإجمالي مشترياته، وموقع التوصيل المحفوظ لتسهيل طلباته المستقبلية بضغطة واحدة.
          </p>
        </div>

        <div className="relative min-w-[240px] max-w-sm flex-1">
          <Search className="w-4 h-4 text-[#7A756F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم أو الهاتف أو المنطقة..."
            className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-[#E5E4DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
          />
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">إجمالي الزبائن المسجلين</p>
          <p className="font-mono text-2xl font-bold text-[#1A1817] tabular-nums">
            {customers.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">زبائن متكررين (2+ شراء)</p>
          <p className="font-mono text-2xl font-bold text-[#1B5E3C] tabular-nums">
            {repeatCustomersCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">مجموع عمليات الشراء</p>
          <p className="font-mono text-2xl font-bold text-[#1A1817] tabular-nums">
            {totalPurchases}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">متوسط قيمة الطلب</p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-[#1A1817] tabular-nums">
            {formatIQD(avgOrderVal)}
          </p>
        </div>
      </div>

      {/* Customers List */}
      {filteredCustomers.length === 0 ? (
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-12 text-center space-y-2">
          <p className="font-display text-base font-bold text-[#1A1817]">
            لا توجد سجلات زبائن بعد
          </p>
          <p className="text-xs text-[#6B6660]">
            يُضاف كل زبون تلقائياً عند تأكيد أول طلب له مع تحديث عدّاد مرات الشراء وحفظ موقعه بدقة.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCustomers.map((customer) => {
            const expanded = expandedUid === customer.uid;
            const customerOrders = orders.filter((o) => o.customerId === customer.uid);
            return (
              <article
                key={customer.uid}
                className="bg-white border border-[#E5E4DF] rounded-xl overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#1B5E3C]">
                        {getLoyaltyLabel(customer.purchaseCount)}
                      </span>
                      <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                      <span className="text-[#6B6660]">
                        آخر طلب: {formatDateArabic(customer.lastOrderAt)}
                      </span>
                      {customer.lastOrderNumber && (
                        <>
                          <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                          <span className="font-mono text-[#5E5A56]">{customer.lastOrderNumber}</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold text-[#1A1817]">
                      {customer.name}{' '}
                      <span className="font-mono text-xs font-normal text-[#5E5A56] tabular-nums" dir="ltr">
                        ({customer.phone})
                      </span>
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E5A56]">
                      <MapPin className="w-3.5 h-3.5 text-[#1B5E3C] shrink-0" />
                      <span>
                        {customer.savedDistrict}
                        {customer.savedLandmark ? ` — ${customer.savedLandmark}` : ''}
                      </span>
                      <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                      <span className="tabular-nums">
                        {customer.savedDistanceKm.toFixed(1)} كم
                      </span>
                      <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                      <a
                        href={buildGoogleMapsLink(customer.savedLat, customer.savedLng)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1B5E3C] hover:underline font-medium"
                      >
                        <span>خريطة الموقع</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  {/* Purchase Count Highlight */}
                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-center">
                      <p className="text-[11px] text-[#6B6660]">مرات الشراء</p>
                      <p className="font-mono text-2xl font-bold text-[#1B5E3C] tabular-nums">
                        {customer.purchaseCount}
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="text-[11px] text-[#6B6660]">إجمالي المشتريات</p>
                      <p className="font-mono text-lg font-bold text-[#1A1817] tabular-nums">
                        {formatIQD(customer.totalSpent)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] border-t border-[#ECECE8] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedUid(expanded ? null : customer.uid)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A1817] hover:text-[#1B5E3C] cursor-pointer"
                  >
                    {expanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>سجل الطلبات السابقة ({customerOrders.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartOrderForCustomer(customer)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-md cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>تسهيل طلب جديد بعنوانه المحفوظ</span>
                  </button>
                </div>

                {/* Expanded Past Orders */}
                {expanded && (
                  <div className="p-4 sm:p-5 border-t border-[#ECECE8] bg-white">
                    {customerOrders.length === 0 ? (
                      <p className="text-xs text-[#6B6660]">لا توجد تفاصيل طلبات محفوظة حالياً.</p>
                    ) : (
                      <ul className="divide-y divide-[#F0EFEA] text-xs">
                        {customerOrders.map((order) => (
                          <li
                            key={order.id}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="space-y-0.5">
                              <p className="font-semibold text-[#1A1817] tabular-nums">
                                <span className="font-mono">{order.orderNumber}</span> · الطلب رقم{' '}
                                {order.customerPurchaseNumber} ·{' '}
                                {ORDER_STATUS_META[order.status]?.label}
                              </p>
                              <p className="text-[#6B6660]">
                                {formatDateArabic(order.createdAt)} · {order.itemCount} عبوة · توصيل{' '}
                                {formatIQD(order.deliveryFee)} ({order.distanceKm.toFixed(1)} كم)
                              </p>
                            </div>
                            <span className="font-mono font-bold text-[#1A1817] tabular-nums">
                              {formatIQD(order.total)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
