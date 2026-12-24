import { useEffect, useMemo, useState } from 'react';
import {
  LogIn,
  LogOut,
  Menu,
  ScanBarcode,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  BAGHDAD_DISTRICTS,
  CATEGORY_LABELS,
  DEFAULT_STORE_SETTINGS,
  formatIQD,
  generateOrderBarcode,
  generateOrderNumber,
  INITIAL_PRODUCTS,
  PRODUCT_IMAGES,
} from './data/catalog';
import {
  AppView,
  CartItem,
  CustomerProfile,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  StoreSettings,
} from './types';
import { normalizePhone } from './utils/delivery';
import { BarcodeModal } from './components/BarcodeModal';
import { BarcodeScannerView } from './components/BarcodeScannerView';
import {
  CartCheckoutDrawer,
  CheckoutFormState,
} from './components/CartCheckoutDrawer';
import { CustomersView } from './components/CustomersView';
import { OrdersView } from './components/OrdersView';
import { ProductCard } from './components/ProductCard';

const CART_STORAGE_KEY = 'alkaram_roastery_cart_v1';

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('store');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const isAdmin = Boolean(
    user && user.email === ADMIN_EMAIL && user.emailVerified,
  );

  // Store Catalog & Settings
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [usingLocalCatalog, setUsingLocalCatalog] = useState(true);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Cart & Drawer
  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [barcodeModalProduct, setBarcodeModalProduct] = useState<Product | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showQrWelcome, setShowQrWelcome] = useState<boolean>(() => {
    try {
      return new URLSearchParams(window.location.search).get('qr') === '1';
    } catch {
      return false;
    }
  });

  // Authenticated Data
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [savedCustomerProfile, setSavedCustomerProfile] = useState<CustomerProfile | null>(null);
  const [checkoutPrefill, setCheckoutPrefill] = useState<Partial<CheckoutFormState> | null>(null);

  // Persist cart in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  // Brief toast helper
  function showToast(msg: string) {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2400);
  }

  // Sync browser page title with store name
  useEffect(() => {
    document.title = `${settings.shopName} — حب وشامية وجبس`;
  }, [settings.shopName]);

  // Startup connection check + public catalog & settings fetch
  useEffect(() => {
    void testConnection();
    void fetchPublicCatalogAndSettings();
  }, []);

  async function fetchPublicCatalogAndSettings() {
    try {
      const settingsSnap = await getDoc(doc(db, 'settings', 'store'));
      if (settingsSnap.exists()) {
        setSettings(settingsSnap.data() as StoreSettings);
      }
    } catch {
      // Fallback to default settings silently if not seeded yet
    }

    try {
      const q = query(collection(db, 'products'), limit(50));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const fetched: Product[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        setProducts(fetched);
        setUsingLocalCatalog(false);
      } else {
        setProducts(INITIAL_PRODUCTS);
        setUsingLocalCatalog(true);
      }
    } catch {
      setProducts(INITIAL_PRODUCTS);
      setUsingLocalCatalog(true);
    }
  }

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load authenticated orders & customer profiles
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setOrders([]);
      setCustomers([]);
      setSavedCustomerProfile(null);
      return;
    }
    void fetchUserData(user, user.email === ADMIN_EMAIL && user.emailVerified);
  }, [authReady, user?.uid, user?.email, user?.emailVerified]);

  async function fetchUserData(currentUser: User, adminFlag: boolean) {
    setOrdersLoading(true);
    try {
      // Load own customer profile
      const profileRef = doc(db, 'customers', currentUser.uid);
      const profileSnap = await getDoc(profileRef);
      if (profileSnap.exists()) {
        setSavedCustomerProfile(profileSnap.data() as CustomerProfile);
      } else {
        setSavedCustomerProfile(null);
      }
    } catch (err) {
      // Ignore permission or missing profile before first order
      console.warn('Could not load customer profile:', err);
    }

    try {
      const ordersQuery = adminFlag
        ? query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))
        : query(
            collection(db, 'orders'),
            where('customerId', '==', currentUser.uid),
            limit(50),
          );
      const ordersSnap = await getDocs(ordersQuery);
      const fetchedOrders: Order[] = ordersSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Order, 'id'>),
      }));
      // Sort client-side for customer queries without composite index requirement
      if (!adminFlag) {
        fetchedOrders.sort((a, b) => {
          const tA = (a.createdAt as { seconds?: number })?.seconds || 0;
          const tB = (b.createdAt as { seconds?: number })?.seconds || 0;
          return tB - tA;
        });
      }
      setOrders(fetchedOrders);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      } catch {
        setOrders([]);
      }
    } finally {
      setOrdersLoading(false);
    }

    if (adminFlag) {
      try {
        const custQuery = query(collection(db, 'customers'), limit(100));
        const custSnap = await getDocs(custQuery);
        const fetchedCustomers: CustomerProfile[] = custSnap.docs.map(
          (d) => d.data() as CustomerProfile,
        );
        fetchedCustomers.sort((a, b) => b.purchaseCount - a.purchaseCount);
        setCustomers(fetchedCustomers);
      } catch (err) {
        console.warn('Could not load customers list:', err);
      }
    }
  }

  async function handleSignIn() {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('تم تسجيل الدخول بنجاح.');
    } catch (err) {
      console.error('Sign-in failed:', err);
      showToast('لم يكتمل تسجيل الدخول.');
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    showToast('تم تسجيل الخروج.');
  }

  // Cart Actions
  function handleAddToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          barcode: product.barcode,
          price: product.price,
          weight: product.weight,
          imageKey: product.imageKey,
          quantity: 1,
        },
      ];
    });
    showToast(`تمت إضافة «${product.name}» إلى السلة`);
  }

  function handleUpdateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  function handleRemoveItem(productId: string) {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }

  function handleClearCart() {
    setCart([]);
  }

  function handleLookupCustomerByPhone(phone: string): CustomerProfile | null {
    const clean = normalizePhone(phone);
    if (clean.length < 6) return null;
    const matchInAll = customers.find((c) => normalizePhone(c.phone) === clean);
    if (matchInAll) return matchInAll;
    if (savedCustomerProfile && normalizePhone(savedCustomerProfile.phone) === clean) {
      return savedCustomerProfile;
    }
    return null;
  }

  // Submit Order Atomically (creates order + updates customer purchase count & saved location)
  async function handleSubmitOrder(payload: {
    form: CheckoutFormState;
    distanceKm: number;
    subtotal: number;
    deliveryFee: number;
    discount: number;
    total: number;
    previousPurchases: number;
  }): Promise<Order> {
    if (!user) {
      throw new Error('يرجى تسجيل الدخول لإتمام الطلب.');
    }

    const orderId = `ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const orderNumber = generateOrderNumber();
    const orderBarcode = generateOrderBarcode();
    const targetCustomerId = user.uid;

    // Fetch latest customer doc to ensure exact purchase count increment
    const customerRef = doc(db, 'customers', targetCustomerId);
    const existingCustSnap = await getDoc(customerRef);
    const existingCust = existingCustSnap.exists()
      ? (existingCustSnap.data() as CustomerProfile)
      : null;

    const nextPurchaseNumber = (existingCust?.purchaseCount || 0) + 1;
    const nextTotalSpent = (existingCust?.totalSpent || 0) + payload.total;

    const orderItems = cart.slice(0, 30).map((item) => ({
      productId: item.productId,
      name: item.name,
      barcode: item.barcode,
      price: item.price,
      weight: item.weight,
      quantity: item.quantity,
    }));
    const itemCount = orderItems.reduce((sum, i) => sum + i.quantity, 0);

    const orderDocData = {
      orderNumber,
      orderBarcode,
      customerId: targetCustomerId,
      customerName: payload.form.customerName.trim().slice(0, 100),
      customerPhone: payload.form.customerPhone.trim().slice(0, 24),
      customerPurchaseNumber: nextPurchaseNumber,
      district: payload.form.district.trim().slice(0, 120),
      landmark: payload.form.landmark.trim().slice(0, 240),
      deliveryNotes: payload.form.deliveryNotes.trim().slice(0, 300),
      lat: payload.form.lat,
      lng: payload.form.lng,
      accuracyMeters: Math.max(0, Math.round(payload.form.accuracyMeters)),
      distanceKm: payload.distanceKm,
      subtotal: payload.subtotal,
      deliveryFee: payload.deliveryFee,
      discount: payload.discount,
      total: payload.total,
      status: 'pending' as OrderStatus,
      paymentMethod: 'cod' as const,
      items: orderItems,
      itemCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), orderDocData);

    if (existingCust) {
      batch.update(customerRef, {
        name: payload.form.customerName.trim().slice(0, 100),
        phone: payload.form.customerPhone.trim().slice(0, 24),
        purchaseCount: nextPurchaseNumber,
        totalSpent: nextTotalSpent,
        savedDistrict: payload.form.district.trim().slice(0, 120),
        savedLandmark: payload.form.landmark.trim().slice(0, 240),
        savedNotes: payload.form.deliveryNotes.trim().slice(0, 300),
        savedLat: payload.form.lat,
        savedLng: payload.form.lng,
        savedDistanceKm: payload.distanceKm,
        savedAccuracyMeters: Math.max(0, Math.round(payload.form.accuracyMeters)),
        lastOrderNumber: orderNumber,
        lastOrderAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(customerRef, {
        uid: targetCustomerId,
        name: payload.form.customerName.trim().slice(0, 100),
        phone: payload.form.customerPhone.trim().slice(0, 24),
        email: (user.email || '').slice(0, 120),
        purchaseCount: 1,
        totalSpent: payload.total,
        savedDistrict: payload.form.district.trim().slice(0, 120),
        savedLandmark: payload.form.landmark.trim().slice(0, 240),
        savedNotes: payload.form.deliveryNotes.trim().slice(0, 300),
        savedLat: payload.form.lat,
        savedLng: payload.form.lng,
        savedDistanceKm: payload.distanceKm,
        savedAccuracyMeters: Math.max(0, Math.round(payload.form.accuracyMeters)),
        lastOrderNumber: orderNumber,
        lastOrderAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'orders+customers');
    }

    const createdOrder: Order = {
      id: orderId,
      ...orderDocData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Refresh local state immediately
    setOrders((prev) => [createdOrder, ...prev]);
    await fetchUserData(user, isAdmin);
    return createdOrder;
  }

  // Save Customer's Own Address Profile
  async function handleSaveOwnAddress(payload: {
    name: string;
    phone: string;
    district: string;
    landmark: string;
    notes: string;
    lat: number;
    lng: number;
    accuracyMeters: number;
    distanceKm: number;
  }) {
    if (!user) return;
    const customerRef = doc(db, 'customers', user.uid);
    const snap = await getDoc(customerRef);
    try {
      if (snap.exists()) {
        await updateDoc(customerRef, {
          name: payload.name.trim().slice(0, 100),
          phone: payload.phone.trim().slice(0, 24),
          savedDistrict: payload.district.trim().slice(0, 120),
          savedLandmark: payload.landmark.trim().slice(0, 240),
          savedNotes: payload.notes.trim().slice(0, 300),
          savedLat: payload.lat,
          savedLng: payload.lng,
          savedDistanceKm: payload.distanceKm,
          savedAccuracyMeters: Math.max(0, Math.round(payload.accuracyMeters)),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(customerRef, {
          uid: user.uid,
          name: payload.name.trim().slice(0, 100),
          phone: payload.phone.trim().slice(0, 24),
          email: (user.email || '').slice(0, 120),
          purchaseCount: 0,
          totalSpent: 0,
          savedDistrict: payload.district.trim().slice(0, 120),
          savedLandmark: payload.landmark.trim().slice(0, 240),
          savedNotes: payload.notes.trim().slice(0, 300),
          savedLat: payload.lat,
          savedLng: payload.lng,
          savedDistanceKm: payload.distanceKm,
          savedAccuracyMeters: Math.max(0, Math.round(payload.accuracyMeters)),
          lastOrderNumber: '',
          lastOrderAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await fetchUserData(user, isAdmin);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `customers/${user.uid}`);
    }
  }

  // Update Order Status
  async function handleUpdateOrderStatus(order: Order, nextStatus: OrderStatus) {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: nextStatus } : o)),
      );
      showToast('تم تحديث حالة الطلب.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  }

  async function handleDeleteOrder(orderId: string) {
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      showToast('تم حذف الطلب.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
    }
  }

  function handleReorder(order: Order) {
    const newItems: CartItem[] = order.items.map((item) => {
      const match = products.find((p) => p.id === item.productId || p.barcode === item.barcode);
      return {
        productId: match?.id || item.productId,
        name: match?.name || item.name,
        barcode: match?.barcode || item.barcode,
        price: match?.price || item.price,
        weight: match?.weight || item.weight,
        imageKey: match?.imageKey || 'white_seeds',
        quantity: item.quantity,
      };
    });
    setCart(newItems);
    setCheckoutPrefill({
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      district: order.district,
      landmark: order.landmark,
      deliveryNotes: order.deliveryNotes,
      lat: order.lat,
      lng: order.lng,
      accuracyMeters: order.accuracyMeters,
    });
    setCartOpen(true);
  }

  function handleStartOrderForCustomer(customer: CustomerProfile) {
    setCheckoutPrefill({
      customerName: customer.name,
      customerPhone: customer.phone,
      district: customer.savedDistrict || BAGHDAD_DISTRICTS[0].name,
      landmark: customer.savedLandmark || '',
      deliveryNotes: customer.savedNotes || '',
      lat: customer.savedLat || BAGHDAD_DISTRICTS[0].lat,
      lng: customer.savedLng || BAGHDAD_DISTRICTS[0].lng,
      accuracyMeters: customer.savedAccuracyMeters || 50,
    });
    setView('store');
    setCartOpen(true);
    showToast(`تم تجهيز بيانات «${customer.name}» وعنوانه المحفوظ.`);
  }

  // Admin: Seed initial 10 products + store settings into Firestore
  async function handleSeedCatalog() {
    if (!isAdmin) return;
    try {
      const batch = writeBatch(db);
      INITIAL_PRODUCTS.forEach((p) => {
        batch.set(doc(db, 'products', p.id), {
          name: p.name,
          category: p.category,
          barcode: p.barcode,
          price: p.price,
          weight: p.weight,
          stock: p.stock,
          imageKey: p.imageKey,
          description: p.description,
          featured: p.featured,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      batch.set(doc(db, 'settings', 'store'), {
        ...DEFAULT_STORE_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await fetchPublicCatalogAndSettings();
      showToast('تم حفظ أصناف المحمصة الـ10 في قاعدة البيانات.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  }

  async function handleAddProduct(
    prod: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  ) {
    if (!isAdmin) return;
    const prodId = `prod-${Date.now()}`;
    try {
      await setDoc(doc(db, 'products', prodId), {
        ...prod,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await fetchPublicCatalogAndSettings();
      showToast(`تمت إضافة «${prod.name}» للكتالوج.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${prodId}`);
    }
  }

  async function handleDeleteProduct(productId: string) {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'products', productId));
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      showToast('تم حذف المنتج.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  }

  async function handleSaveSettings(next: StoreSettings) {
    if (!isAdmin) return;
    const cleaned: StoreSettings = {
      ...next,
      shopName: next.shopName.trim().slice(0, 100),
      shopPhone: next.shopPhone.trim().slice(0, 30),
      shopAddress: next.shopAddress.trim().slice(0, 200),
    };
    try {
      await setDoc(doc(db, 'settings', 'store'), {
        ...cleaned,
        updatedAt: serverTimestamp(),
      });
      setSettings(cleaned);
      showToast('تم حفظ بيانات المتجر وإعدادات التوصيل.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/store');
    }
  }

  // Filtered Products
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, categoryFilter, searchQuery]);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((item) => {
      map[item.productId] = item.quantity;
    });
    return map;
  }, [cart]);

  const navItems: { id: AppView; label: string }[] = [
    { id: 'store', label: 'المتجر' },
    { id: 'scanner', label: 'ماسح الباركود' },
    { id: 'orders', label: 'الطلبات' },
    { id: 'customers', label: 'الزبائن' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#1A1817]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#F7F7F5]/95 backdrop-blur-sm border-b border-[#E5E4DF] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <button
            type="button"
            onClick={() => {
              setView('store');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-extrabold tracking-tight text-[#1A1817] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.shopName}
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5E5A56]">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#1A1817] font-semibold border-[#1B5E3C]'
                      : 'border-transparent hover:text-[#1A1817]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (Cart) + mobile menu toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">السلة ({cartCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="القائمة"
              className="md:hidden p-2 text-[#1A1817] rounded-lg hover:bg-[#ECECE7] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#E5E4DF] bg-white px-4 py-3 flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`text-right px-3 py-2.5 text-sm rounded-lg cursor-pointer ${
                  view === item.id
                    ? 'bg-[#1B5E3C]/10 text-[#1B5E3C] font-semibold'
                    : 'text-[#5E5A56] hover:bg-[#F7F7F5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'store' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
            {/* Compact onboarding banner shown only when arriving via scanned Store QR */}
            {showQrWelcome && (
              <div className="bg-[#1B5E3C]/8 border border-[#1B5E3C]/20 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm font-medium text-[#154A2F]">
                  أهلاً بك في {settings.shopName}. سجّل بياناتك وعنوانك لسهولة الطلب وحساب عدد مرات شرائك تلقائياً.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowQrWelcome(false);
                      setView('customers');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    تسجيل بياناتي وموقعي
                  </button>
                  <button
                    type="button"
                    aria-label="إغلاق الرسالة"
                    onClick={() => setShowQrWelcome(false)}
                    className="p-1.5 text-[#154A2F] hover:bg-[#1B5E3C]/10 rounded-md cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Hero Split Section */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#1B5E3C]">
                    تحميص يومي طازج · {settings.shopAddress}
                  </p>
                  <h1
                    className="font-display font-extrabold text-[#1A1817] leading-[1.2] tracking-tight"
                    style={{
                      fontSize: 'clamp(2rem, 3.6vw, 3.15rem)',
                      textWrap: 'balance',
                    }}
                  >
                    حب وشامية وجبس طازج يُوصل لباب بيتك
                  </h1>
                  <p className="text-sm sm:text-base text-[#5E5A56] leading-relaxed max-w-lg">
                    اختر أصنافك أو امسح باركود أي عبوة، وحدّد موقعك بدقة على الخريطة لمعرفة كلفة التوصيل الفورية والوقت المتوقع قبل تأكيد طلبك.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#catalog"
                    className="px-6 py-3 text-sm font-bold text-white bg-[#1B5E3C] hover:bg-[#154A2F] rounded-lg transition-colors whitespace-nowrap"
                  >
                    تصفح الأصناف
                  </a>
                  <button
                    type="button"
                    onClick={() => setView('scanner')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#1A1817] bg-white border border-[#DFDED8] hover:border-[#1A1817]/40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ScanBarcode className="w-4 h-4 text-[#1B5E3C]" />
                    <span>امسح الباركود</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="h-full min-h-[260px] aspect-[16/9] lg:aspect-auto rounded-2xl overflow-hidden border border-[#E5E4DF] bg-[#ECECE7]">
                  <img
                    src={PRODUCT_IMAGES.hero}
                    alt={`تشكيلة ${settings.shopName} من الحب الأبيض والأسود والشامية والجبس الطازج`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </section>

            {/* Full-width 4-column Store Features Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#E5E4DF] py-6">
              <div className="space-y-1">
                <p className="font-mono text-sm font-bold text-[#1A1817] tabular-nums">
                  {formatIQD(settings.tier1Fee)} – {formatIQD(settings.tier3Fee)}
                </p>
                <p className="text-xs text-[#6B6660]">
                  كلفة التوصيل تُحسب بدقة حسب المسافة
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-mono text-sm font-bold text-[#1B5E3C] tabular-nums">
                  {formatIQD(settings.freeDeliveryThreshold)}
                </p>
                <p className="text-xs text-[#6B6660]">
                  توصيل مجاني للطلبات فوق هذا المبلغ
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#1A1817]">
                  باركود لكل صنف وفاتورة
                </p>
                <p className="text-xs text-[#6B6660]">
                  مسح بالكاميرا أو قارئ USB وطباعة ملصقات
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-[#1A1817]">
                  سجل مرات الشراء والعنوان
                </p>
                <p className="text-xs text-[#6B6660]">
                  تتبع الزبائن الدائمين وحفظ موقعهم تلقائياً
                </p>
              </div>
            </section>

            {/* Catalog Section */}
            <section id="catalog" className="space-y-6 scroll-mt-20">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1A1817]">
                    الأصناف المتوفرة اليوم
                  </h2>
                  <p className="text-sm text-[#5E5A56]">
                    ابحث باسم الصنف أو اكتب رقم الباركود للإضافة السريعة.
                  </p>
                </div>

                {/* Search by Name or Barcode */}
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-[#7A756F] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث بالاسم أو الباركود..."
                    className="w-full pr-10 pl-4 py-2.5 text-sm bg-white border border-[#E5E4DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1B5E3C]/25 focus:border-[#1B5E3C]"
                  />
                </div>
              </div>

              {/* Segmented Category Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#ECECE7] rounded-lg w-fit">
                {(['all', 'seeds', 'popcorn', 'chips', 'bundles'] as const).map((cat) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white text-[#1A1817] shadow-sm'
                          : 'text-[#5E5A56] hover:text-[#1A1817]'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  );
                })}
              </div>

              {/* Uniform 3-Column Product Grid */}
              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-[#E5E4DF] rounded-xl p-12 text-center space-y-2">
                  <p className="font-display text-base font-bold text-[#1A1817]">
                    لا توجد أصناف مطابقة للبحث
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                    }}
                    className="text-xs font-semibold text-[#1B5E3C] hover:underline cursor-pointer"
                  >
                    عرض جميع الأصناف
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantityInCart={cartQtyMap[product.id] || 0}
                      onAdd={handleAddToCart}
                      onUpdateQty={handleUpdateQty}
                      onShowBarcode={setBarcodeModalProduct}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {view === 'scanner' && (
          <BarcodeScannerView
            products={products}
            settings={settings}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
            cartCount={cartCount}
          />
        )}

        {view === 'orders' && (
          <OrdersView
            user={user}
            isAdmin={isAdmin}
            onSignIn={handleSignIn}
            orders={orders}
            products={products}
            usingLocalCatalog={usingLocalCatalog}
            settings={settings}
            loading={ordersLoading}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onDeleteOrder={handleDeleteOrder}
            onReorder={handleReorder}
            onSaveSettings={handleSaveSettings}
            onSeedCatalog={handleSeedCatalog}
            onAddProduct={handleAddProduct}
            onDeleteProduct={handleDeleteProduct}
          />
        )}

        {view === 'customers' && (
          <CustomersView
            user={user}
            isAdmin={isAdmin}
            onSignIn={handleSignIn}
            customers={customers}
            orders={orders}
            settings={settings}
            savedCustomerProfile={savedCustomerProfile}
            onSaveOwnAddress={handleSaveOwnAddress}
            onStartOrderForCustomer={handleStartOrderForCustomer}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#E5E4DF] bg-white mt-16 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5E5A56]">
          <div className="space-y-1">
            <p className="font-display text-sm font-bold text-[#1A1817]">
              {settings.shopName}
            </p>
            <p>
              {settings.shopAddress}
              {settings.shopPhone && (
                <>
                  {' '}·{' '}
                  <a
                    href={`tel:${settings.shopPhone.replace(/\s+/g, '')}`}
                    className="font-mono tabular-nums text-[#1B5E3C] hover:underline"
                    dir="ltr"
                  >
                    {settings.shopPhone}
                  </a>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {user ? (
              <div className="flex items-center gap-3">
                <span className="text-[#1A1817] font-medium">
                  {user.displayName || user.email}
                  {isAdmin ? ' (مدير المتجر)' : ''}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 text-[#5E5A56] hover:text-rose-700 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>خروج</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 text-[#1B5E3C] font-semibold hover:underline cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل الدخول بحساب Google</span>
              </button>
            )}
            <span aria-hidden="true" className="text-[#C7C5BE]">·</span>
            <span>© {new Date().getFullYear()} {settings.shopName}</span>
          </div>
        </div>
      </footer>

      {/* Slide-Over Shopping Cart + Accurate Location Delivery + Summary */}
      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        settings={settings}
        user={user}
        onSignIn={handleSignIn}
        savedCustomerProfile={savedCustomerProfile}
        prefillData={checkoutPrefill}
        onClearPrefill={() => setCheckoutPrefill(null)}
        onLookupCustomerByPhone={handleLookupCustomerByPhone}
        onSubmitOrder={handleSubmitOrder}
        onOpenBarcodeScanner={() => setView('scanner')}
      />

      {/* Product Barcode Modal */}
      <BarcodeModal
        product={barcodeModalProduct}
        shopName={settings.shopName}
        onClose={() => setBarcodeModalProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {/* Crisp Transient Feedback Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#1A1817] text-white text-xs font-medium shadow-lg no-print"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
