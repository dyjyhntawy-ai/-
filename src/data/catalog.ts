import { DistrictPreset, Product, ProductCategory, StoreSettings } from '../types';

export const PRODUCT_IMAGES: Record<string, string> = {
  hero: '/src/assets/images/hero_roastery_spread_1798139603945.jpg',
  white_seeds: '/src/assets/images/product_white_seeds_1798139602564.jpg',
  sunflower_seeds: '/src/assets/images/product_sunflower_seeds_1798139601909.jpg',
  pistachios: '/src/assets/images/product_pistachios_1798139603550.jpg',
  popcorn_caramel: '/src/assets/images/product_popcorn_caramel_1798139603534.jpg',
  kettle_chips: '/src/assets/images/product_kettle_chips_1798139604782.jpg',
};

export const CATEGORY_LABELS: Record<ProductCategory | 'all', string> = {
  all: 'جميع الأصناف',
  seeds: 'حب ومكسرات',
  popcorn: 'شامية طازجة',
  chips: 'جبس ومقرمشات',
  bundles: 'بوكسات اللمة',
};

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  shopName: 'محمصة الكرم',
  shopPhone: '0770 123 4567',
  shopAddress: 'بغداد — الكرادة داخل، قرب ساحة كهرمانة',
  shopLat: 33.3046,
  shopLng: 44.4322,
  tier1Km: 2,
  tier1Fee: 2000,
  tier2Km: 5,
  tier2Fee: 3000,
  tier3Km: 10,
  tier3Fee: 4500,
  perKmFee: 500,
  roadFactor: 1.25,
  freeDeliveryThreshold: 35000,
};

export const BAGHDAD_DISTRICTS: DistrictPreset[] = [
  { id: 'karrada', name: 'الكرادة داخل / خارج', lat: 33.3038, lng: 44.4312 },
  { id: 'jadriya', name: 'الجادرية', lat: 33.2856, lng: 44.3834 },
  { id: 'mansour', name: 'المنصور', lat: 33.3142, lng: 44.3498 },
  { id: 'ziyuna', name: 'زيونة', lat: 33.3292, lng: 44.4581 },
  { id: 'adhamiyah', name: 'الأعظمية', lat: 33.3728, lng: 44.3612 },
  { id: 'dora', name: 'الدورة', lat: 33.2494, lng: 44.4017 },
  { id: 'kadhimiya', name: 'الكاظمية', lat: 33.3792, lng: 44.3372 },
  { id: 'new_baghdad', name: 'بغداد الجديدة', lat: 33.3156, lng: 44.4774 },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-white-seeds',
    name: 'حب أبيض عراقي محمص',
    category: 'seeds',
    barcode: '6291041500012',
    price: 3500,
    weight: '250 غم',
    stock: 48,
    imageKey: 'white_seeds',
    description: 'حب يقطين أبيض كبير محمص يومياً بملح البحر الخفيف لقرمشة متوازنة.',
    featured: true,
  },
  {
    id: 'prod-sunflower-salted',
    name: 'حب أسود دوار الشمس مملح',
    category: 'seeds',
    barcode: '6291041500029',
    price: 2500,
    weight: '250 غم',
    stock: 64,
    imageKey: 'sunflower_seeds',
    description: 'بذور دوار شمس مخططة منتقاة بعناية ومحمصة على نار هادئة.',
    featured: true,
  },
  {
    id: 'prod-pistachio-roasted',
    name: 'فستق حلبي محمص فاخر',
    category: 'seeds',
    barcode: '6291041500036',
    price: 12000,
    weight: '250 غم',
    stock: 22,
    imageKey: 'pistachios',
    description: 'فستق حلبي أخضر مفتوح طبيعياً ومملح بدرجة معتدلة مع تحميص طازج.',
    featured: true,
  },
  {
    id: 'prod-popcorn-caramel',
    name: 'شامية بالكراميل والزبدة',
    category: 'popcorn',
    barcode: '6291041500043',
    price: 3000,
    weight: '180 غم',
    stock: 40,
    imageKey: 'popcorn_caramel',
    description: 'ذرة شامية هشة مغلفة بطبقة كراميل ذهبية غنية مع لمسة زبدة طبيعية.',
    featured: true,
  },
  {
    id: 'prod-popcorn-butter',
    name: 'شامية بالزبدة والملح',
    category: 'popcorn',
    barcode: '6291041500050',
    price: 2000,
    weight: '150 غم',
    stock: 55,
    imageKey: 'popcorn_caramel',
    description: 'شامية كلاسيكية طازجة محضرة بالزبدة الصفراء والملح الناعم.',
    featured: false,
  },
  {
    id: 'prod-chips-chili-lime',
    name: 'جبس مموج فلفل حار وليمون',
    category: 'chips',
    barcode: '6291041500067',
    price: 2500,
    weight: '160 غم',
    stock: 72,
    imageKey: 'kettle_chips',
    description: 'رقائق بطاطا مقطعة سميكة بتتبيلة البابريكا الحارة وبرش الليمون الحامض.',
    featured: true,
  },
  {
    id: 'prod-chips-vinegar',
    name: 'جبس عائلي بالخل والملح',
    category: 'chips',
    barcode: '6291041500074',
    price: 2250,
    weight: '160 غم',
    stock: 58,
    imageKey: 'kettle_chips',
    description: 'جبس مقرمش بنكهة الخل المعتق وملح البحر دون زيوت مهدرجة.',
    featured: false,
  },
  {
    id: 'prod-seeds-mix',
    name: 'خلطة الكرم الخاصة للمكسرات',
    category: 'seeds',
    barcode: '6291041500081',
    price: 9500,
    weight: '400 غم',
    stock: 30,
    imageKey: 'pistachios',
    description: 'توليفة متوازنة من الفستق الحلبي والحب الأبيض ودوار الشمس المحمص.',
    featured: false,
  },
  {
    id: 'prod-bundle-family',
    name: 'بوكس السهرة العائلية الكبير',
    category: 'bundles',
    barcode: '6291041500098',
    price: 16500,
    weight: '1 كغم مشكل',
    stock: 18,
    imageKey: 'hero',
    description: 'يضم حب أبيض وحب أسود وشامية كراميل وجبس حار وليمون في تغليف محكم.',
    featured: true,
  },
  {
    id: 'prod-bundle-match',
    name: 'بوكس المباراة للأصدقاء',
    category: 'bundles',
    barcode: '6291041500104',
    price: 11000,
    weight: '650 غم مشكل',
    stock: 25,
    imageKey: 'hero',
    description: 'اختيار سريع لسهرة المباراة: عبوتين جبس مع حب أسود وشامية زبدة.',
    featured: false,
  },
];

export const ORDER_STATUS_META: Record<
  string,
  { label: string; colorClass: string }
> = {
  pending: { label: 'بانتظار التأكيد', colorClass: 'text-amber-800' },
  preparing: { label: 'قيد التحضير', colorClass: 'text-sky-800' },
  out_for_delivery: { label: 'خرج مع المندوب', colorClass: 'text-[#1B5E3C]' },
  delivered: { label: 'تم التسليم', colorClass: 'text-[#1B5E3C]' },
  cancelled: { label: 'ملغي', colorClass: 'text-rose-700' },
};

export function getLoyaltyLabel(purchaseCount: number): string {
  if (purchaseCount >= 5) return 'زبون دائم (VIP)';
  if (purchaseCount >= 2) return 'زبون متكرر';
  if (purchaseCount === 1) return 'زبون جديد';
  return 'أول طلب';
}

export function formatIQD(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} د.ع`;
}

export function formatDateArabic(val: unknown): string {
  if (!val) return 'الآن';
  try {
    let date: Date;
    if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
      date = (val as { toDate: () => Date }).toDate();
    } else if (val instanceof Date) {
      date = val;
    } else {
      date = new Date(String(val));
    }
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('ar-IQ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

export function generateOrderNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${num}`;
}

export function generateOrderBarcode(): string {
  const ts = String(Date.now()).slice(-6);
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `6299${ts}${rand}`;
}
