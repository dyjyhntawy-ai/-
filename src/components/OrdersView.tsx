import { useState } from 'react';
import {
  Database,
  ExternalLink,
  LogIn,
  MapPin,
  PackagePlus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  CATEGORY_LABELS,
  formatDateArabic,
  formatIQD,
  ORDER_STATUS_META,
} from '../data/catalog';
import {
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  StoreSettings,
} from '../types';
import { buildGoogleMapsLink } from '../utils/delivery';
import { BarcodeSvg } from './BarcodeSvg';

type AdminTab = 'orders' | 'products' | 'delivery_settings';

interface OrdersViewProps {
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  orders: Order[];
  products: Product[];
  usingLocalCatalog: boolean;
  settings: StoreSettings;
  loading: boolean;
  onUpdateOrderStatus: (order: Order, nextStatus: OrderStatus) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
  onReorder: (order: Order) => void;
  onSaveSettings: (next: StoreSettings) => Promise<void>;
  onSeedCatalog: () => Promise<void>;
  onAddProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

export function OrdersView({
  user,
  isAdmin,
  onSignIn,
  orders,
  products,
  usingLocalCatalog,
  settings,
  loading,
  onUpdateOrderStatus,
  onDeleteOrder,
  onReorder,
  onSaveSettings,
  onSeedCatalog,
  onAddProduct,
  onDeleteProduct,
}: OrdersViewProps) {
  const [tab, setTab] = useState<AdminTab>('orders');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);

  // Add Product form state
  const [newProd, setNewProd] = useState<{
    name: string;
    category: ProductCategory;
    barcode: string;
    price: number;
    weight: string;
    stock: number;
    imageKey: string;
    description: string;
  }>({
    name: '',
    category: 'seeds',
    barcode: `6291041${String(Math.floor(100000 + Math.random() * 899999))}`,
    price: 3000,
    weight: '250 غم',
    stock: 30,
    imageKey: 'white_seeds',
    description: '',
  });
  const [savingProd, setSavingProd] = useState(false);
  const [prodMsg, setProdMsg] = useState<string | null>(null);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#1A1817]">
            سجل وإدارة الطلبات
          </h1>
          <p className="text-sm text-[#5E5A56] leading-relaxed">
            لحماية خصوصية الزبائن وعناوين التوصيل، سجّل دخولك بحساب Google لعرض طلباتك وتتبعها أو إدارة المحل.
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

  const filteredOrders = orders.filter((order) => {
    const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      order.orderNumber.toLowerCase().includes(q) ||
      order.orderBarcode.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      order.customerPhone.includes(q) ||
      order.district.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const totalDeliveryCollected = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.deliveryFee, 0);
  const activeCount = orders.filter(
    (o) => o.status === 'pending' || o.status === 'preparing' || o.status === 'out_for_delivery',
  ).length;

  async function handleSaveSettingsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSavedMsg(null);
    try {
      await onSaveSettings(settingsDraft);
      setSettingsSavedMsg('تم حفظ إعدادات التوصيل وموقع المحل بنجاح.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSeedClick() {
    setSeeding(true);
    try {
      await onSeedCatalog();
    } finally {
      setSeeding(false);
    }
  }

  async function handleAddProductSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newProd.name.trim() || !newProd.barcode.trim()) return;
    setSavingProd(true);
    setProdMsg(null);
    try {
      await onAddProduct({
        ...newProd,
        featured: false,
      });
      setProdMsg(`تمت إضافة «${newProd.name}» بنجاح مع باركود ${newProd.barcode}.`);
      setNewProd({
        name: '',
        category: 'seeds',
        barcode: `6291041${String(Math.floor(100000 + Math.random() * 899999))}`,
        price: 3000,
        weight: '250 غم',
        stock: 30,
        imageKey: 'white_seeds',
        description: '',
      });
    } finally {
      setSavingProd(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E4DF] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#1B5E3C]">
            {isAdmin ? 'لوحة إدارة المحل والتوصيل' : 'حسابي وطلباتي السابقة'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1817]">
            {isAdmin ? 'إدارة الطلبات والتوصيل والباركود' : 'سجل طلباتي وتتبع التوصيل'}
          </h1>
        </div>

        {isAdmin && usingLocalCatalog && (
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedClick}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1A1817] hover:bg-[#2C2927] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{seeding ? 'جاري التهيئة...' : 'حفظ الأصناف الافتراضية (10) في قاعدة البيانات'}</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">إجمالي الطلبات</p>
          <p className="font-mono text-2xl font-bold text-[#1A1817] tabular-nums">
            {orders.length}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">طلبات نشطة حالياً</p>
          <p className="font-mono text-2xl font-bold text-[#1B5E3C] tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">{isAdmin ? 'إجمالي المبيعات' : 'إجمالي مشترياتي'}</p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-[#1A1817] tabular-nums">
            {formatIQD(totalRevenue)}
          </p>
        </div>
        <div className="bg-white border border-[#E5E4DF] rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#6B6660]">مجموع أجور التوصيل</p>
          <p className="font-mono text-xl sm:text-2xl font-bold text-[#1A1817] tabular-nums">
            {formatIQD(totalDeliveryCollected)}
          </p>
        </div>
      </div>

      {/* Admin Segmented Tabs */}
      {isAdmin && (
        <div className="inline-flex items-center gap-1 p-1 bg-[#ECECE7] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'orders'
                ? 'bg-white text-[#1A1817] shadow-sm'
                : 'text-[#5E5A56] hover:text-[#1A1817]'
            }`}
          >
            الطلبات ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'products'
                ? 'bg-white text-[#1A1817] shadow-sm'
                : 'text-[#5E5A56] hover:text-[#1A1817]'
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>المنتجات والباركود</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSettingsDraft(settings);
              setTab('delivery_settings');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'delivery_settings'
                ? 'bg-white text-[#1A1817] shadow-sm'
                : 'text-[#5E5A56] hover:text-[#1A1817]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>بيانات المتجر والتوصيل</span>
          </button>
        </div>
      )}

      {/* TAB 1: ORDERS LIST */}
      {tab === 'orders' && (
        <section className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#7A756F] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث برقم الطلب، الباركود، الاسم أو الهاتف..."
                className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-[#E5E4DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'preparing', 'out_for_delivery', 'delivered', 'cancelled'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-[#1A1817] text-white border-[#1A1817]'
                        : 'bg-white text-[#5E5A56] border-[#E5E4DF] hover:text-[#1A1817]'
                    }`}
                  >
                    {st === 'all' ? 'الكل' : ORDER_STATUS_META[st].label}
                  </button>
                ),
              )}
            </div>
          </div>

          {loading ? (
            <div className="bg-white border border-[#E5E4DF] rounded-xl p-10 text-center text-sm text-[#6B6660]">
              جاري تحميل الطلبات...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#E5E4DF] rounded-xl p-12 text-center space-y-2">
              <p className="font-display text-base font-bold text-[#1A1817]">
                لا توجد طلبات مطابقة
              </p>
              <p className="text-xs text-[#6B6660]">
                ستظهر هنا كل الطلبات مع باركود الفاتورة وتكلفة التوصيل وموقع الزبون وعدد مرات شرائه.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const expanded = expandedOrderId === order.id;
                const statusInfo = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
                const isPrintingThis = printingOrderId === order.id;
                return (
                  <article
                    key={order.id}
                    className={`bg-white border border-[#E5E4DF] rounded-xl overflow-hidden ${
                      isPrintingThis ? 'print-area' : ''
                    }`}
                  >
                    {/* Order Summary Header Row */}
                    <div className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[#1A1817] tabular-nums">
                            {order.orderNumber}
                          </span>
                          <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                          <span className={`font-semibold ${statusInfo.colorClass}`}>
                            {statusInfo.label}
                          </span>
                          <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                          <span className="text-[#1B5E3C] font-semibold tabular-nums">
                            الطلب رقم {order.customerPurchaseNumber} للزبون
                          </span>
                          <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                          <span className="text-[#6B6660]">
                            {formatDateArabic(order.createdAt)}
                          </span>
                        </div>

                        <h3 className="font-display text-base font-bold text-[#1A1817]">
                          {order.customerName}{' '}
                          <span className="font-mono text-xs font-normal text-[#5E5A56] tabular-nums" dir="ltr">
                            ({order.customerPhone})
                          </span>
                        </h3>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E5A56]">
                          <MapPin className="w-3.5 h-3.5 text-[#1B5E3C] shrink-0" />
                          <span>
                            {order.district}
                            {order.landmark ? ` — ${order.landmark}` : ''}
                          </span>
                          <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                          <span className="tabular-nums">{order.distanceKm.toFixed(1)} كم</span>
                          <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
                          <a
                            href={buildGoogleMapsLink(order.lat, order.lng)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#1B5E3C] hover:underline font-medium no-print"
                          >
                            <span>فتح الموقع</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>

                      <div className="text-left space-y-1 shrink-0">
                        <p className="font-mono text-lg font-bold text-[#1A1817] tabular-nums">
                          {formatIQD(order.total)}
                        </p>
                        <p className="text-[11px] text-[#6B6660] tabular-nums">
                          توصيل: {order.deliveryFee === 0 ? 'مجاني' : formatIQD(order.deliveryFee)} · {order.itemCount} عبوة
                        </p>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="px-4 sm:px-5 py-2.5 bg-[#FAF9F6] border-t border-[#ECECE8] flex flex-wrap items-center justify-between gap-3 no-print">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedOrderId(expanded ? null : order.id)}
                          className="text-xs font-semibold text-[#1A1817] hover:text-[#1B5E3C] cursor-pointer"
                        >
                          {expanded ? 'إخفاء التفاصيل' : 'عرض التفاصيل والباركود'}
                        </button>

                        <span aria-hidden="true" className="text-[#C7C5BE]">·</span>

                        <button
                          type="button"
                          onClick={() => onReorder(order)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E3C] hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>إعادة الطلب</span>
                        </button>

                        <span aria-hidden="true" className="text-[#C7C5BE]">·</span>

                        <button
                          type="button"
                          onClick={() => {
                            setExpandedOrderId(order.id);
                            setPrintingOrderId(order.id);
                            window.setTimeout(() => {
                              window.print();
                              setPrintingOrderId(null);
                            }, 150);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#5E5A56] hover:text-[#1A1817] cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          <span>طباعة الفاتورة</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {isAdmin ? (
                          <>
                            <select
                              aria-label="تحديث حالة الطلب"
                              value={order.status}
                              onChange={(e) =>
                                onUpdateOrderStatus(order, e.target.value as OrderStatus)
                              }
                              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-[#DFDED8] rounded-md focus:outline-none focus:border-[#1B5E3C] cursor-pointer"
                            >
                              {Object.entries(ORDER_STATUS_META).map(([key, meta]) => (
                                <option key={key} value={key}>
                                  {meta.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              aria-label="حذف الطلب"
                              onClick={() => onDeleteOrder(order.id)}
                              className="p-1.5 text-[#7A756F] hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          order.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => onUpdateOrderStatus(order, 'cancelled')}
                              className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                            >
                              إلغاء الطلب
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {/* Expanded Full Details & Barcode */}
                    {(expanded || isPrintingThis) && (
                      <div className="p-4 sm:p-5 border-t border-[#ECECE8] grid grid-cols-1 md:grid-cols-12 gap-5 bg-white">
                        <div className="md:col-span-8 space-y-2">
                          <h4 className="text-xs font-bold text-[#1A1817]">
                            الأصناف المطلوبة
                          </h4>
                          <ul className="divide-y divide-[#F0EFEA] text-xs">
                            {order.items.map((item, idx) => (
                              <li
                                key={`${item.productId}-${idx}`}
                                className="py-2 flex items-center justify-between gap-2"
                              >
                                <div>
                                  <span className="font-semibold text-[#1A1817]">
                                    {item.name} × {item.quantity}
                                  </span>
                                  <span className="text-[#7A756F] font-mono mr-2 tabular-nums" dir="ltr">
                                    ({item.barcode})
                                  </span>
                                </div>
                                <span className="font-mono font-semibold text-[#1A1817] tabular-nums">
                                  {formatIQD(item.price * item.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>
                          {order.deliveryNotes && (
                            <p className="text-xs text-[#5E5A56] pt-2">
                              ملاحظات التوصيل: <strong className="text-[#1A1817]">{order.deliveryNotes}</strong>
                            </p>
                          )}
                          <p className="text-[11px] font-mono text-[#7A756F] tabular-nums" dir="ltr">
                            GPS: {order.lat.toFixed(6)}, {order.lng.toFixed(6)} (±{order.accuracyMeters}m)
                          </p>
                        </div>

                        <div className="md:col-span-4 bg-[#FAF9F6] border border-[#E5E4DF] rounded-lg p-3.5 flex flex-col items-center justify-center gap-1">
                          <span className="text-[11px] text-[#6B6660]">باركود الطلب</span>
                          <BarcodeSvg value={order.orderBarcode} height={46} width={1.6} fontSize={11} />
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ADMIN PRODUCTS & BARCODE MANAGEMENT */}
      {isAdmin && tab === 'products' && (
        <section className="space-y-6">
          <form
            onSubmit={handleAddProductSubmit}
            className="bg-white border border-[#E5E4DF] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#1A1817]">
              إضافة صنف جديد مع باركود
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#1A1817]">اسم المنتج *</label>
                <input
                  required
                  type="text"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  placeholder="مثال: حب قرع محمص بالليمون"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#1A1817]">القسم</label>
                <select
                  value={newProd.category}
                  onChange={(e) =>
                    setNewProd({ ...newProd, category: e.target.value as ProductCategory })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg"
                >
                  <option value="seeds">حب ومكسرات</option>
                  <option value="popcorn">شامية طازجة</option>
                  <option value="chips">جبس ومقرمشات</option>
                  <option value="bundles">بوكسات اللمة</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#1A1817]">رقم الباركود *</label>
                <div className="flex gap-1.5">
                  <input
                    required
                    type="text"
                    dir="ltr"
                    value={newProd.barcode}
                    onChange={(e) => setNewProd({ ...newProd, barcode: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums text-left"
                  />
                  <button
                    type="button"
                    title="توليد باركود عشوائي"
                    onClick={() =>
                      setNewProd({
                        ...newProd,
                        barcode: `6291041${String(Math.floor(100000 + Math.random() * 899999))}`,
                      })
                    }
                    className="px-2.5 bg-[#F2F1EE] hover:bg-[#E7E5E0] rounded-lg cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-[#1A1817]" />
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#1A1817]">السعر (د.ع) *</label>
                <input
                  required
                  type="number"
                  min={250}
                  step={250}
                  value={newProd.price}
                  onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#1A1817]">الوزن / الحجم *</label>
                <input
                  required
                  type="text"
                  value={newProd.weight}
                  onChange={(e) => setNewProd({ ...newProd, weight: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#1A1817]">الكمية المتوفرة</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={newProd.stock}
                  onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums"
                />
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-[#1A1817]">وصف مختصر</label>
                <input
                  type="text"
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  placeholder="وصف خفيف للنكهة والتحميص..."
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg"
                />
              </div>
            </div>

            {prodMsg && (
              <p className="text-xs text-[#1B5E3C] bg-[#1B5E3C]/8 rounded-lg px-3 py-2">
                {prodMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProd}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              <span>{savingProd ? 'جاري الحفظ...' : 'إضافة المنتج للكتالوج'}</span>
            </button>
          </form>

          <div className="bg-white border border-[#E5E4DF] rounded-xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E4DF] text-[#5E5A56]">
                <tr>
                  <th className="py-3 px-4 font-semibold">المنتج</th>
                  <th className="py-3 px-4 font-semibold">القسم</th>
                  <th className="py-3 px-4 font-semibold">الباركود</th>
                  <th className="py-3 px-4 font-semibold">السعر</th>
                  <th className="py-3 px-4 font-semibold">المخزون</th>
                  <th className="py-3 px-4 font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EFEA]">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-semibold text-[#1A1817]">
                      {p.name}
                      <span className="text-[#7A756F] font-normal mr-1.5">({p.weight})</span>
                    </td>
                    <td className="py-3 px-4 text-[#5E5A56]">{CATEGORY_LABELS[p.category]}</td>
                    <td className="py-3 px-4 font-mono tabular-nums" dir="ltr">{p.barcode}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{formatIQD(p.price)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">{p.stock}</td>
                    <td className="py-3 px-4">
                      {!usingLocalCatalog && (
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p.id)}
                          className="text-rose-700 hover:underline cursor-pointer"
                        >
                          حذف
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: DELIVERY PRICING & SHOP COORDINATES */}
      {isAdmin && tab === 'delivery_settings' && (
        <form
          onSubmit={handleSaveSettingsSubmit}
          className="bg-white border border-[#E5E4DF] rounded-xl p-5 sm:p-6 space-y-5 max-w-3xl"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-[#1A1817]">
              بيانات المتجر وإعدادات التوصيل
            </h2>
            <p className="text-xs text-[#5E5A56]">
              عدّل اسم متجرك وعنوانه ورقم الهاتف ليظهر فوراً في كل صفحات المتجر والفواتير، مع تحديد تسعيرة التوصيل حسب المسافة.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="shop-name-input" className="block text-xs font-semibold text-[#1A1817]">
                اسم المتجر *
              </label>
              <input
                id="shop-name-input"
                required
                minLength={2}
                maxLength={100}
                type="text"
                value={settingsDraft.shopName}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, shopName: e.target.value })
                }
                placeholder="مثال: محمصة النخيل"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="shop-phone-input" className="block text-xs font-semibold text-[#1A1817]">
                رقم هاتف المتجر
              </label>
              <input
                id="shop-phone-input"
                type="tel"
                dir="ltr"
                maxLength={30}
                value={settingsDraft.shopPhone}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, shopPhone: e.target.value })
                }
                placeholder="0770 123 4567"
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg text-left tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="shop-address-input" className="block text-xs font-semibold text-[#1A1817]">
                عنوان المحل
              </label>
              <input
                id="shop-address-input"
                type="text"
                maxLength={200}
                value={settingsDraft.shopAddress}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, shopAddress: e.target.value })
                }
                placeholder="المدينة — المنطقة، قرب نقطة دالة"
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#DFDED8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1A1817]">خط العرض (Shop Lat)</label>
              <input
                type="number"
                step="0.0001"
                dir="ltr"
                value={settingsDraft.shopLat}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, shopLat: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg text-left tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1A1817]">خط الطول (Shop Lng)</label>
              <input
                type="number"
                step="0.0001"
                dir="ltr"
                value={settingsDraft.shopLng}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, shopLng: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg text-left tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1A1817]">
                سعر التوصيل حتى {settingsDraft.tier1Km} كم (د.ع)
              </label>
              <input
                type="number"
                step={250}
                value={settingsDraft.tier1Fee}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, tier1Fee: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1A1817]">
                سعر التوصيل حتى {settingsDraft.tier2Km} كم (د.ع)
              </label>
              <input
                type="number"
                step={250}
                value={settingsDraft.tier2Fee}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, tier2Fee: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1A1817]">
                سعر التوصيل حتى {settingsDraft.tier3Km} كم (د.ع)
              </label>
              <input
                type="number"
                step={250}
                value={settingsDraft.tier3Fee}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, tier3Fee: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#1A1817]">
                تكلفة كل كم إضافي فوق {settingsDraft.tier3Km} كم
              </label>
              <input
                type="number"
                step={250}
                value={settingsDraft.perKmFee}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, perKmFee: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1A1817]">
                حد التوصيل المجاني (د.ع) — ضع 0 لإلغاء التوصيل المجاني
              </label>
              <input
                type="number"
                step={1000}
                value={settingsDraft.freeDeliveryThreshold}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    freeDeliveryThreshold: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF9F6] border border-[#DFDED8] rounded-lg tabular-nums"
              />
            </div>
          </div>

          {settingsSavedMsg && (
            <p className="text-xs text-[#1B5E3C] bg-[#1B5E3C]/8 rounded-lg px-3 py-2">
              {settingsSavedMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ بيانات المتجر والتوصيل'}</span>
          </button>
        </form>
      )}
    </div>
  );
}
