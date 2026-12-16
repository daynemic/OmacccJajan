export type DefaultMenuCategory = 'Minuman Dingin' | 'Jajanan Krispi' | 'Menu Indomie';
export type MenuCategory = DefaultMenuCategory | (string & {});

export type DrinkSubCategory = 'Latte & Kopi' | 'Teh & Segar' | 'Milky Smooth';

export type IndomieType = 'Indomie Goreng' | 'Indomie Rebus';

export type StockStatus = 'Tersedia' | 'Habis';

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  sortOrder: number;
  isActive: boolean;
  isDefault?: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  subCategory?: DrinkSubCategory | IndomieType | string;
  badgeText?: string;
  price: number;
  promoPrice?: number;
  costPrice?: number;
  description: string;
  image: string;
  stock: StockStatus;
  stockQuantity?: number;
  lowStockThreshold?: number;
  isActive?: boolean;
  isFeatured?: boolean;
}

export interface CartItem {
  menuItemId: string;
  name: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  image: string;
  category: MenuCategory;
}

export type RentalPackageId =
  | 'main-di-tempat'
  | 'sewa-playbox'
  | 'paket-gadang'
  | 'paket-1-hari';

export interface RentalPackage {
  id: RentalPackageId;
  name: string;
  badge: string;
  price: number;
  unitLabel: string;
  unitHours: number;
  minHours: number;
  stepHours: number;
  isFixedBlock?: boolean;
  description: string;
  facilities: string[];
}

export interface RentalBookingDraft {
  packageId: RentalPackageId;
  date: string;
  startTime: string;
  durationHours: number;
  notes?: string;
}

export type BookingRecordStatus = 'Menunggu' | 'Sedang Main' | 'Selesai' | 'Dibatalkan';

export interface BookingRecord {
  id: string;
  customerName: string;
  packageId: RentalPackageId;
  packageName: string;
  date: string;
  startTime: string;
  durationHours: number;
  totalEstimate: number;
  status: BookingRecordStatus;
  createdAt: string;
}

export type SlotStatus = 'LIVE' | 'FULL';

export type SalesChannel = 'Website' | 'WhatsApp' | 'Pembelian langsung' | 'Maxim';

export type OrderStatus =
  | 'Menunggu konfirmasi'
  | 'Dikonfirmasi'
  | 'Sedang diproses'
  | 'Siap diambil'
  | 'Selesai'
  | 'Dibatalkan';

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer Bank' | 'E-Wallet';

export type PaymentStatus =
  | 'Belum dibayar'
  | 'Menunggu verifikasi'
  | 'Berhasil'
  | 'Gagal'
  | 'Refund';

export interface OrderItem {
  menuItemId?: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  subtotal: number;
  isRental?: boolean;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  customerPhone?: string;
  channel: SalesChannel;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  promoCode?: string;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  notes?: string;
  stockDeducted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionRecord {
  id: string;
  orderId: string;
  customerName: string;
  customerPhone?: string;
  channel: SalesChannel;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  proofImageUrl?: string;
  referenceNote?: string;
  verifiedBy?: string;
  paidAt?: string;
  createdAt: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone?: string;
  notes?: string;
  createdAt: string;
}

export type StockChangeType = 'Tambah' | 'Kurangi' | 'Edit' | 'Penjualan' | 'Pembatalan';

export interface StockLogRecord {
  id: string;
  menuItemId: string;
  menuItemName: string;
  type: StockChangeType;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  actor: string;
  createdAt: string;
}

export type PromoDiscountType = 'Persentase' | 'Nominal';

export interface PromoRecord {
  id: string;
  name: string;
  code: string;
  discountType: PromoDiscountType;
  discountValue: number;
  minPurchase: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  description?: string;
}

export type ExpenseCategory =
  | 'Bahan baku'
  | 'Kemasan'
  | 'Listrik'
  | 'Operasional'
  | 'Lainnya';

export interface ExpenseRecord {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  createdBy: string;
  createdAt: string;
}

export type AdminRole = 'owner' | 'kasir';

export interface AdminAccountPublic {
  username: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: AdminRole;
  isActive: boolean;
  isPrimaryOwner?: boolean;
  updatedAt: string;
}

export interface ActivityLogRecord {
  id: string;
  actor: string;
  role: AdminRole;
  action: string;
  module: string;
  detail: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  subBrand: string;
  tagline: string;
  establishedYear: string;
  promoBannerText: string;
  promoBannerActive: boolean;
  heroBannerImage?: string;
  promoImageUrl?: string;
  businessDescription?: string;
  maximUrl?: string;
  address: string;
  mapsUrl: string;
  operatingHours: string;
  instagramHandle: string;
  instagramUrl: string;
  tiktokHandle: string;
  tiktokUrl: string;
  picJeckName: string;
  picJeckPhone: string;
  picReniName: string;
  picReniPhone: string;
  slotStatus: SlotStatus;
  rentalRuleNote: string;
}

export interface StoreState {
  menuItems: MenuItem[];
  categories: CategoryItem[];
  rentalPackages: RentalPackage[];
  bookingRecords: BookingRecord[];
  promos: PromoRecord[];
  settings: StoreSettings;
}

export interface AdminWorkspaceState {
  orders: OrderRecord[];
  transactions: TransactionRecord[];
  customers: CustomerRecord[];
  stockLogs: StockLogRecord[];
  promos: PromoRecord[];
  expenses: ExpenseRecord[];
  staffAccounts: AdminAccountPublic[];
  activityLogs: ActivityLogRecord[];
}
