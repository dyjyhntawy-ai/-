export type ProductCategory = 'seeds' | 'popcorn' | 'chips' | 'bundles';

export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  barcode: string;
  price: number;
  weight: string;
  stock: number;
  imageKey: string;
  description: string;
  featured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  name: string;
  barcode: string;
  price: number;
  weight: string;
  imageKey: string;
  quantity: number;
}

export interface StoreSettings {
  shopName: string;
  shopPhone: string;
  shopAddress: string;
  shopLat: number;
  shopLng: number;
  tier1Km: number;
  tier1Fee: number;
  tier2Km: number;
  tier2Fee: number;
  tier3Km: number;
  tier3Fee: number;
  perKmFee: number;
  roadFactor: number;
  freeDeliveryThreshold: number;
  updatedAt?: unknown;
}

export interface CustomerProfile {
  uid: string;
  name: string;
  phone: string;
  email: string;
  purchaseCount: number;
  totalSpent: number;
  savedDistrict: string;
  savedLandmark: string;
  savedNotes: string;
  savedLat: number;
  savedLng: number;
  savedDistanceKm: number;
  savedAccuracyMeters: number;
  lastOrderNumber: string;
  lastOrderAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  barcode: string;
  price: number;
  weight: string;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderBarcode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerPurchaseNumber: number;
  district: string;
  landmark: string;
  deliveryNotes: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  distanceKm: number;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: 'cod';
  items: OrderItemSnapshot[];
  itemCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DistrictPreset {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface DeliveryCalculation {
  straightLineKm: number;
  distanceKm: number;
  tierLabel: string;
  baseDeliveryFee: number;
  deliveryFee: number;
  isFreeDelivery: boolean;
  remainingForFree: number;
  estimatedMinutes: number;
}

export type AppView = 'store' | 'scanner' | 'orders' | 'customers';
