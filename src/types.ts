export type DeliveryMode = 'auto' | 'manual';

export type OrderStatus =
  | 'paid'
  | 'pending_manual'
  | 'delivered'
  | 'refunded'
  | 'flagged';

export type StaffRole = 'super_admin' | 'manager' | 'support' | 'inventory';

export type AdminLanguage = 'en' | 'hi' | 'es' | 'ar';

export type DatabaseDriver = 'sqlite' | 'mysql' | 'postgresql';

export interface StoreSettings {
  isInstalled: boolean;
  storeName: string;
  tagline: string;
  supportEmail: string;
  currency: string;
  defaultTheme: 'dark' | 'light';
  adminPath: string;
  seoTitle: string;
  seoDescription: string;
  dbDriver: DatabaseDriver;
  dbHost: string;
  dbPort: string;
  dbName: string;
  dbUser: string;
  announcementText: string;
  lowStockEmailEnabled: boolean;
  pushEnabled: boolean;
}

export interface ProductVariant {
  id: string;
  name: string;
  priceDelta: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  deliveryMode: DeliveryMode;
  deliveryNote: string;
  imageUrl: string;
  stockCount: number;
  lowStockThreshold: number;
  supplierId: number | null;
  supplierName?: string | null;
  featured: boolean;
  active: boolean;
  variants: ProductVariant[];
  salesCount: number;
  rating: number;
  metaTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  createdAt: string;
}

export interface LicenseKeyItem {
  id: number;
  productId: number;
  keyValue: string;
  status: 'available' | 'dispensed';
  orderCode: string | null;
  createdAt: string;
}

export interface PaymentGateway {
  id: string;
  name: string;
  providerType: 'crypto' | 'card' | 'upi' | 'wallet';
  description: string;
  enabled: boolean;
  feePercent: number;
  currencies: string[];
  publicConfig: Record<string, string>;
  hasSecretConfigured: boolean;
  priority: number;
}

export interface Coupon {
  id: number;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
}

export interface OrderItem {
  productId: number;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  deliveryMode: DeliveryMode;
  deliveredPayloads: string[];
}

export interface Order {
  id: number;
  orderCode: string;
  customerEmail: string;
  customerName: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  gatewayFee: number;
  totalAmount: number;
  couponCode: string | null;
  gatewayId: string;
  gatewayName: string;
  paymentMeta: string;
  encryptedTxHash: string;
  deliveryMode: 'auto' | 'manual' | 'mixed';
  status: OrderStatus;
  fulfillmentNote: string;
  createdAt: string;
  deliveredAt: string | null;
}

export interface Supplier {
  id: number;
  name: string;
  contactEmail: string;
  portalUrl: string;
  leadTimeHours: number;
  category: string;
  notes: string;
  active: boolean;
}

export interface EmailLog {
  id: number;
  recipient: string;
  subject: string;
  templateType: 'order_confirmation' | 'delivery_confirmation' | 'low_stock_alert' | 'restock_request';
  bodyPreview: string;
  status: 'sent' | 'queued';
  createdAt: string;
}

export interface PushNotification {
  id: number;
  title: string;
  message: string;
  audience: 'all' | 'customers';
  createdBy: string;
  createdAt: string;
}

export interface ChatThread {
  id: number;
  customerEmail: string;
  customerName: string;
  status: 'open' | 'resolved';
  lastMessage: string;
  unreadAdmin: number;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  threadId: number;
  senderType: 'customer' | 'staff';
  senderName: string;
  body: string;
  createdAt: string;
}

export interface StaffMember {
  id: number;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface CustomerProfile {
  id: number;
  name: string;
  email: string;
  isBlacklisted: boolean;
  orderCount: number;
  totalSpent: number;
  createdAt: string;
}

export interface ReviewItem {
  id: number;
  authorName: string;
  authorRole: string;
  productName: string;
  rating: number;
  comment: string;
  verified: boolean;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  totalOrders: number;
  deliveredOrders: number;
  pendingManualOrders: number;
  avgOrderValue: number;
  lowStockProducts: number;
  activeCustomers: number;
  openTickets: number;
  revenueByDay: { date: string; revenue: number; orders: number }[];
  gatewayBreakdown: { name: string; revenue: number; count: number }[];
  topProducts: { name: string; sales: number; revenue: number }[];
}
