import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { INITIAL_STORE_STATE } from '../data/catalogData';
import type {
  AdminRole,
  AdminWorkspaceState,
  BookingRecord,
  BookingRecordStatus,
  CartItem,
  CategoryItem,
  ExpenseCategory,
  MenuItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PromoDiscountType,
  RentalBookingDraft,
  RentalPackageId,
  SalesChannel,
  SlotStatus,
  StoreSettings,
  StoreState,
} from '../types/store';
import { getEffectiveMenuPrice } from '../utils/calculations';
import { sanitizeCartItems, sanitizeRentalDraft } from '../utils/security';

const STORAGE_KEYS = {
  CART: 'omac_cart_v2',
  RENTAL: 'omac_rental_v2',
  LEGACY_STORE: 'omac_store_v2',
  LEGACY_AUTH: 'omac_admin_session_v1',
};

const STORE_SYNC_CHANNEL = 'omac_store_sync_v1';

const EMPTY_WORKSPACE: AdminWorkspaceState = {
  orders: [],
  transactions: [],
  customers: [],
  stockLogs: [],
  promos: [],
  expenses: [],
  staffAccounts: [],
  activityLogs: [],
};

export interface AuthStatusState {
  initialized: boolean;
  envManaged: boolean;
  hasRecoveryPhone: boolean;
  maskedRecoveryPhone: string | null;
  loading: boolean;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface OtpRequestResult {
  ok: boolean;
  deliveryChannel?: 'webhook' | 'server_console';
  maskedPhone?: string;
  expiresInSeconds?: number;
  error?: string;
}

export interface RecoveryPhoneUpdateResult extends ActionResult {
  maskedRecoveryPhone?: string;
}

export interface UploadImageResult {
  ok: boolean;
  imageUrl?: string;
  error?: string;
}

export type ActiveRoute = 'home' | 'admin';

interface StoreContextValue {
  store: StoreState;
  workspace: AdminWorkspaceState;
  workspaceLoading: boolean;
  cartItems: CartItem[];
  rentalBooking: RentalBookingDraft | null;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;
  isAdminAuthenticated: boolean;
  adminUsername: string | null;
  adminRole: AdminRole;
  authStatus: AuthStatusState;
  activeRoute: ActiveRoute;
  navigateTo: (route: ActiveRoute) => void;
  refreshAuthStatus: () => Promise<void>;
  refreshAdminWorkspace: () => Promise<void>;
  setupAdmin: (
    username: string,
    password: string,
    recoveryPhone: string
  ) => Promise<ActionResult>;
  loginWithCredentials: (username: string, password: string) => Promise<ActionResult>;
  requestPasswordResetOtp: (username: string, phone: string) => Promise<OtpRequestResult>;
  resetAdminPasswordWithOtp: (
    username: string,
    otp: string,
    newPassword: string
  ) => Promise<ActionResult>;
  updateAdminRecoveryPhone: (recoveryPhone: string) => Promise<RecoveryPhoneUpdateResult>;
  changeAdminPassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  logoutAdmin: () => Promise<void>;

  // Cart actions
  addToCart: (item: MenuItem, quantity?: number) => void;
  updateCartQuantity: (menuItemId: string, delta: number) => void;
  removeFromCart: (menuItemId: string) => void;
  clearCart: () => void;

  // Public Website order submission
  submitWebsiteOrder: (payload: {
    customerName?: string;
    customerPhone?: string;
    promoCode?: string;
    notes?: string;
  }) => Promise<{ ok: boolean; orderId?: string; error?: string }>;

  // Rental booking draft actions
  saveRentalBooking: (draft: RentalBookingDraft) => void;
  clearRentalBooking: () => void;

  // Admin Menu CRUD
  uploadMenuImage: (file: File) => Promise<UploadImageResult>;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => Promise<ActionResult>;
  updateMenuItem: (id: string, updates: Partial<MenuItem>) => Promise<ActionResult>;
  deleteMenuItem: (id: string) => Promise<ActionResult>;
  toggleMenuStock: (id: string) => Promise<ActionResult>;

  // Admin Category CRUD
  addCategory: (cat: {
    name: string;
    description: string;
    image: string;
    sortOrder?: number;
    isActive?: boolean;
  }) => Promise<ActionResult>;
  updateCategory: (id: string, updates: Partial<CategoryItem>) => Promise<ActionResult>;
  deleteCategory: (id: string) => Promise<ActionResult>;

  // Admin Stock Management
  adjustMenuStock: (
    menuItemId: string,
    payload: {
      type: 'Tambah' | 'Kurangi' | 'Edit';
      quantity: number;
      reason: string;
      lowStockThreshold?: number;
    }
  ) => Promise<ActionResult>;

  // Admin Orders & Transactions
  createAdminOrder: (payload: {
    customerName: string;
    customerPhone?: string;
    channel: SalesChannel;
    items: Array<{
      menuItemId?: string;
      name?: string;
      category?: string;
      quantity: number;
      unitPrice?: number;
      isRental?: boolean;
    }>;
    promoCode?: string;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    status: OrderStatus;
    notes?: string;
    createdAt?: string;
  }) => Promise<ActionResult>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<ActionResult>;
  updateTransaction: (
    trxId: string,
    updates: {
      paymentStatus?: PaymentStatus;
      paymentMethod?: PaymentMethod;
      proofImageUrl?: string;
      referenceNote?: string;
    }
  ) => Promise<ActionResult>;

  // Admin Promos
  addPromo: (payload: {
    name: string;
    code: string;
    discountType: PromoDiscountType;
    discountValue: number;
    minPurchase: number;
    startDate: string;
    endDate: string;
    isActive: boolean;
    description?: string;
  }) => Promise<ActionResult>;
  updatePromo: (id: string, updates: Record<string, unknown>) => Promise<ActionResult>;
  deletePromo: (id: string) => Promise<ActionResult>;

  // Admin Expenses
  addExpense: (payload: {
    date: string;
    category: ExpenseCategory;
    description: string;
    amount: number;
  }) => Promise<ActionResult>;
  deleteExpense: (id: string) => Promise<ActionResult>;

  // Admin Rental & Slot Management
  setSlotStatus: (status: SlotStatus) => Promise<ActionResult>;
  updateRentalPackagePrice: (packageId: RentalPackageId, price: number) => Promise<ActionResult>;
  addBookingRecord: (record: Omit<BookingRecord, 'id' | 'createdAt'>) => Promise<ActionResult>;
  updateBookingStatus: (id: string, status: BookingRecordStatus) => Promise<ActionResult>;
  deleteBookingRecord: (id: string) => Promise<ActionResult>;

  // Admin Profile, Staff & Settings
  updateOwnProfile: (payload: {
    displayName?: string;
    email?: string;
    phone?: string;
  }) => Promise<ActionResult>;
  addStaffAccount: (payload: {
    username: string;
    displayName: string;
    email?: string;
    phone?: string;
    role: AdminRole;
    password: string;
  }) => Promise<ActionResult>;
  updateStaffAccount: (
    username: string,
    updates: { role?: AdminRole; isActive?: boolean; displayName?: string }
  ) => Promise<ActionResult>;
  deleteStaffAccount: (username: string) => Promise<ActionResult>;
  updateSettings: (updates: Partial<StoreSettings>) => Promise<ActionResult>;
  resetStoreDefaults: () => Promise<ActionResult>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function detectInitialRoute(): ActiveRoute {
  if (typeof window === 'undefined') return 'home';
  return window.location.pathname.startsWith('/admin') ? 'admin' : 'home';
}

function loadValidatedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.CART);
    if (!raw) return [];
    return sanitizeCartItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

function loadValidatedRental(): RentalBookingDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.RENTAL);
    if (!raw) return null;
    return sanitizeRentalDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<StoreState>(INITIAL_STORE_STATE);
  const [workspace, setWorkspace] = useState<AdminWorkspaceState>(EMPTY_WORKSPACE);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>(loadValidatedCart);
  const [rentalBooking, setRentalBooking] = useState<RentalBookingDraft | null>(
    loadValidatedRental
  );

  // Admin Bearer token strictly in memory
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole>('owner');
  const [authStatus, setAuthStatus] = useState<AuthStatusState>({
    initialized: true,
    envManaged: false,
    hasRecoveryPhone: false,
    maskedRecoveryPhone: null,
    loading: true,
  });

  const [activeRoute, setActiveRoute] = useState<ActiveRoute>(detectInitialRoute);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const isAdminAuthenticated = Boolean(adminToken);

  const broadcastStoreUpdate = useCallback((nextStore: StoreState) => {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel(STORE_SYNC_CHANNEL);
        channel.postMessage(nextStore);
        channel.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { store?: StoreState };
      if (data.store) {
        setStore(data.store);
        setCartItems((prev) => sanitizeCartItems(prev, data.store!.menuItems));
      }
    } catch {
      // ignore offline
    }
  }, []);

  const refreshAdminWorkspace = useCallback(async () => {
    if (!adminToken) return;
    setWorkspaceLoading(true);
    try {
      const res = await fetch('/api/admin/workspace', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAdminUsername(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        store?: StoreState;
        workspace?: AdminWorkspaceState;
      };
      if (data.store) setStore(data.store);
      if (data.workspace) setWorkspace(data.workspace);
    } catch {
      // ignore
    } finally {
      setWorkspaceLoading(false);
    }
  }, [adminToken]);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      const res = await fetch('/api/auth/status', { headers, cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        initialized: boolean;
        envManaged: boolean;
        authenticated: boolean;
        username: string | null;
        role?: AdminRole | null;
        hasRecoveryPhone?: boolean;
        maskedRecoveryPhone?: string | null;
      };
      setAuthStatus({
        initialized: Boolean(data.initialized),
        envManaged: Boolean(data.envManaged),
        hasRecoveryPhone: Boolean(data.hasRecoveryPhone),
        maskedRecoveryPhone: data.maskedRecoveryPhone ?? null,
        loading: false,
      });
      if (adminToken && !data.authenticated) {
        setAdminToken(null);
        setAdminUsername(null);
        setWorkspace(EMPTY_WORKSPACE);
      } else if (data.authenticated && data.username) {
        setAdminUsername(data.username);
        if (data.role) setAdminRole(data.role);
      }
    } catch {
      setAuthStatus((prev) => ({ ...prev, loading: false }));
    }
  }, [adminToken]);

  useEffect(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.LEGACY_AUTH);
      window.localStorage.removeItem(STORAGE_KEYS.LEGACY_STORE);
    } catch {
      // ignore
    }
    void refreshStore();
    void refreshAuthStatus();
  }, [refreshStore, refreshAuthStatus]);

  useEffect(() => {
    if (adminToken) {
      void refreshAdminWorkspace();
    }
  }, [adminToken, refreshAdminWorkspace]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cartItems));
    } catch {
      // ignore
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.RENTAL, JSON.stringify(rentalBooking));
    } catch {
      // ignore
    }
  }, [rentalBooking]);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(STORE_SYNC_CHANNEL);
        channel.onmessage = (event: MessageEvent<StoreState>) => {
          if (event.data && Array.isArray(event.data.menuItems)) {
            setStore(event.data);
          }
        };
      }
    } catch {
      // ignore
    }

    const handlePopState = () => {
      setActiveRoute(detectInitialRoute());
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      channel?.close();
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigateTo = useCallback((route: ActiveRoute) => {
    setActiveRoute(route);
    const targetPath = route === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setupAdmin = useCallback(
    async (
      username: string,
      password: string,
      recoveryPhone: string
    ): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, recoveryPhone }),
        });
        const data = (await res.json()) as {
          token?: string;
          username?: string;
          role?: AdminRole;
          envManaged?: boolean;
          hasRecoveryPhone?: boolean;
          maskedRecoveryPhone?: string | null;
          error?: string;
        };
        if (!res.ok || !data.token) {
          return {
            ok: false,
            error: data.error || 'Gagal membuat akun admin.',
          };
        }
        setAdminToken(data.token);
        setAdminUsername(data.username ?? username.trim().toLowerCase());
        setAdminRole(data.role ?? 'owner');
        setAuthStatus({
          initialized: true,
          envManaged: Boolean(data.envManaged),
          hasRecoveryPhone: Boolean(data.hasRecoveryPhone),
          maskedRecoveryPhone: data.maskedRecoveryPhone ?? null,
          loading: false,
        });
        setIsLoginModalOpen(false);
        navigateTo('admin');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server autentikasi.' };
      }
    },
    [navigateTo]
  );

  const loginWithCredentials = useCallback(
    async (username: string, password: string): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = (await res.json()) as {
          token?: string;
          username?: string;
          role?: AdminRole;
          envManaged?: boolean;
          hasRecoveryPhone?: boolean;
          maskedRecoveryPhone?: string | null;
          error?: string;
        };
        if (!res.ok || !data.token) {
          return {
            ok: false,
            error: data.error || 'Login gagal. Periksa kembali kredensial Anda.',
          };
        }
        setAdminToken(data.token);
        setAdminUsername(data.username ?? username.trim().toLowerCase());
        setAdminRole(data.role ?? 'owner');
        setAuthStatus({
          initialized: true,
          envManaged: Boolean(data.envManaged),
          hasRecoveryPhone: Boolean(data.hasRecoveryPhone),
          maskedRecoveryPhone: data.maskedRecoveryPhone ?? null,
          loading: false,
        });
        setIsLoginModalOpen(false);
        navigateTo('admin');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server autentikasi.' };
      }
    },
    [navigateTo]
  );

  const requestPasswordResetOtp = useCallback(
    async (username: string, phone: string): Promise<OtpRequestResult> => {
      try {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, phone }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          deliveryChannel?: 'webhook' | 'server_console';
          maskedPhone?: string;
          expiresInSeconds?: number;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: data.error || 'Gagal mengirim kode OTP pemulihan password.',
          };
        }
        return {
          ok: true,
          deliveryChannel: data.deliveryChannel,
          maskedPhone: data.maskedPhone,
          expiresInSeconds: data.expiresInSeconds,
        };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server untuk mengirim kode OTP.' };
      }
    },
    []
  );

  const resetAdminPasswordWithOtp = useCallback(
    async (username: string, otp: string, newPassword: string): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, otp, newPassword }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: data.error || 'Gagal mereset password admin.',
          };
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server autentikasi.' };
      }
    },
    []
  );

  const updateAdminRecoveryPhone = useCallback(
    async (recoveryPhone: string): Promise<RecoveryPhoneUpdateResult> => {
      if (!adminToken) return { ok: false, error: 'Sesi admin tidak aktif.' };
      try {
        const res = await fetch('/api/admin/recovery-phone', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ recoveryPhone }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          maskedRecoveryPhone?: string;
          workspace?: AdminWorkspaceState;
          error?: string;
        };
        if (res.status === 401) {
          setAdminToken(null);
          setAdminUsername(null);
          setIsLoginModalOpen(true);
        }
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: data.error || 'Gagal memperbarui nomor WhatsApp pemulihan.',
          };
        }
        setAuthStatus((prev) => ({
          ...prev,
          hasRecoveryPhone: true,
          maskedRecoveryPhone: data.maskedRecoveryPhone ?? prev.maskedRecoveryPhone,
        }));
        if (data.workspace) setWorkspace(data.workspace);
        return { ok: true, maskedRecoveryPhone: data.maskedRecoveryPhone };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server.' };
      }
    },
    [adminToken]
  );

  const changeAdminPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<ActionResult> => {
      if (!adminToken) return { ok: false, error: 'Sesi admin tidak aktif.' };
      try {
        const res = await fetch('/api/admin/change-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          workspace?: AdminWorkspaceState;
          error?: string;
        };
        if (res.status === 401 && data.error?.includes('Sesi')) {
          setAdminToken(null);
          setAdminUsername(null);
          setIsLoginModalOpen(true);
        }
        if (!res.ok) {
          return { ok: false, error: data.error || 'Gagal mengganti password.' };
        }
        if (data.workspace) setWorkspace(data.workspace);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server.' };
      }
    },
    [adminToken]
  );

  const logoutAdmin = useCallback(async () => {
    const token = adminToken;
    setAdminToken(null);
    setAdminUsername(null);
    setWorkspace(EMPTY_WORKSPACE);
    navigateTo('home');
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // ignore
      }
    }
  }, [adminToken, navigateTo]);

  const authorizedMutation = useCallback(
    async (
      url: string,
      method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
      body?: unknown
    ): Promise<ActionResult> => {
      if (!adminToken) {
        setIsLoginModalOpen(true);
        return { ok: false, error: 'Silakan login sebagai admin terlebih dahulu.' };
      }
      try {
        const res = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        const data = (await res.json()) as {
          store?: StoreState;
          workspace?: AdminWorkspaceState;
          error?: string;
        };
        if (res.status === 401) {
          setAdminToken(null);
          setAdminUsername(null);
          setIsLoginModalOpen(true);
          return {
            ok: false,
            error: data.error || 'Sesi admin berakhir. Silakan login ulang.',
          };
        }
        if (!res.ok) {
          return {
            ok: false,
            error: data.error || 'Gagal menyimpan perubahan ke server.',
          };
        }
        if (data.store) {
          setStore(data.store);
          setCartItems((prev) => sanitizeCartItems(prev, data.store!.menuItems));
          broadcastStoreUpdate(data.store);
        }
        if (data.workspace) {
          setWorkspace(data.workspace);
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Koneksi ke server terganggu.' };
      }
    },
    [adminToken, broadcastStoreUpdate]
  );

  // Cart actions (using effective promoPrice automatically)
  const addToCart = useCallback((item: MenuItem, quantity = 1) => {
    if (item.stock === 'Habis' || item.isActive === false) return;
    const safeQty = Math.min(99, Math.max(1, Math.round(quantity)));
    const effectivePrice = getEffectiveMenuPrice(item);
    setCartItems((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id
            ? {
                ...c,
                quantity: Math.min(99, c.quantity + safeQty),
                price: effectivePrice,
                ...(effectivePrice < item.price ? { originalPrice: item.price } : {}),
                name: item.name,
                image: item.image,
              }
            : c
        );
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          price: effectivePrice,
          ...(effectivePrice < item.price ? { originalPrice: item.price } : {}),
          quantity: safeQty,
          image: item.image,
          category: item.category,
        },
      ];
    });
  }, []);

  const updateCartQuantity = useCallback((menuItemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((c) =>
          c.menuItemId === menuItemId
            ? { ...c, quantity: Math.min(99, c.quantity + delta) }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((menuItemId: string) => {
    setCartItems((prev) => prev.filter((c) => c.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => {
    setCartItems([]);
    setRentalBooking(null);
  }, []);

  const submitWebsiteOrder = useCallback(
    async (payload: {
      customerName?: string;
      customerPhone?: string;
      promoCode?: string;
      notes?: string;
    }): Promise<{ ok: boolean; orderId?: string; error?: string }> => {
      const items: Array<{
        menuItemId?: string;
        name: string;
        category: string;
        quantity: number;
        unitPrice: number;
        isRental?: boolean;
      }> = cartItems.map((c) => ({
        menuItemId: c.menuItemId,
        name: c.name,
        category: c.category,
        quantity: c.quantity,
        unitPrice: c.price,
      }));

      if (rentalBooking) {
        const pkg = store.rentalPackages.find((p) => p.id === rentalBooking.packageId);
        items.push({
          name: `${pkg?.name ?? rentalBooking.packageId} (${rentalBooking.date} ${rentalBooking.startTime})`,
          category: 'Rental PACE PS BOX',
          quantity: 1,
          unitPrice: pkg?.price ?? 0,
          isRental: true,
        });
      }

      if (items.length === 0) {
        return { ok: false, error: 'Keranjang masih kosong.' };
      }

      try {
        const res = await fetch('/api/public/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: payload.customerName?.trim() || 'Pelanggan Website',
            customerPhone: payload.customerPhone?.trim() || undefined,
            promoCode: payload.promoCode?.trim() || undefined,
            notes: payload.notes?.trim() || undefined,
            items,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          orderId?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || 'Gagal mencatat pesanan website.' };
        }
        return { ok: true, orderId: data.orderId };
      } catch {
        return { ok: false, error: 'Gagal terhubung ke server.' };
      }
    },
    [cartItems, rentalBooking, store.rentalPackages]
  );

  const saveRentalBooking = useCallback((draft: RentalBookingDraft) => {
    const clean = sanitizeRentalDraft(draft);
    if (clean) setRentalBooking(clean);
  }, []);

  const clearRentalBooking = useCallback(() => {
    setRentalBooking(null);
  }, []);

  const uploadMenuImage = useCallback(
    async (file: File): Promise<UploadImageResult> => {
      if (!adminToken) {
        setIsLoginModalOpen(true);
        return { ok: false, error: 'Silakan login sebagai admin terlebih dahulu.' };
      }
      const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
      if (!allowedTypes.has(file.type)) {
        return { ok: false, error: 'Format gambar harus PNG, JPG, atau WEBP.' };
      }
      if (file.size <= 0 || file.size > 3 * 1024 * 1024) {
        return { ok: false, error: 'Ukuran foto harus kurang dari 3 MB.' };
      }
      try {
        const buffer = await file.arrayBuffer();
        const res = await fetch('/api/admin/upload-image', {
          method: 'POST',
          headers: {
            'Content-Type': file.type,
            Authorization: `Bearer ${adminToken}`,
          },
          body: buffer,
        });
        const data = (await res.json()) as { imageUrl?: string; error?: string };
        if (res.status === 401) {
          setAdminToken(null);
          setAdminUsername(null);
          setIsLoginModalOpen(true);
          return { ok: false, error: data.error || 'Sesi admin berakhir.' };
        }
        if (!res.ok || !data.imageUrl) {
          return { ok: false, error: data.error || 'Gagal mengunggah foto.' };
        }
        return { ok: true, imageUrl: data.imageUrl };
      } catch {
        return { ok: false, error: 'Koneksi ke server terganggu saat mengunggah foto.' };
      }
    },
    [adminToken]
  );

  // Admin Menu CRUD
  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id'>) => authorizedMutation('/api/admin/menu', 'POST', item),
    [authorizedMutation]
  );
  const updateMenuItem = useCallback(
    (id: string, updates: Partial<MenuItem>) =>
      authorizedMutation(`/api/admin/menu/${encodeURIComponent(id)}`, 'PATCH', updates),
    [authorizedMutation]
  );
  const deleteMenuItem = useCallback(
    (id: string) =>
      authorizedMutation(`/api/admin/menu/${encodeURIComponent(id)}`, 'DELETE'),
    [authorizedMutation]
  );
  const toggleMenuStock = useCallback(
    (id: string) =>
      authorizedMutation(`/api/admin/menu/${encodeURIComponent(id)}/toggle-stock`, 'POST'),
    [authorizedMutation]
  );

  // Admin Category CRUD
  const addCategory = useCallback(
    (cat: {
      name: string;
      description: string;
      image: string;
      sortOrder?: number;
      isActive?: boolean;
    }) => authorizedMutation('/api/admin/categories', 'POST', cat),
    [authorizedMutation]
  );
  const updateCategory = useCallback(
    (id: string, updates: Partial<CategoryItem>) =>
      authorizedMutation(`/api/admin/categories/${encodeURIComponent(id)}`, 'PATCH', updates),
    [authorizedMutation]
  );
  const deleteCategory = useCallback(
    (id: string) =>
      authorizedMutation(`/api/admin/categories/${encodeURIComponent(id)}`, 'DELETE'),
    [authorizedMutation]
  );

  // Admin Stock
  const adjustMenuStock = useCallback(
    (
      menuItemId: string,
      payload: {
        type: 'Tambah' | 'Kurangi' | 'Edit';
        quantity: number;
        reason: string;
        lowStockThreshold?: number;
      }
    ) =>
      authorizedMutation(
        `/api/admin/stock/${encodeURIComponent(menuItemId)}/adjust`,
        'POST',
        payload
      ),
    [authorizedMutation]
  );

  // Admin Orders & Transactions
  const createAdminOrder = useCallback(
    (payload: {
      customerName: string;
      customerPhone?: string;
      channel: SalesChannel;
      items: Array<{
        menuItemId?: string;
        name?: string;
        category?: string;
        quantity: number;
        unitPrice?: number;
        isRental?: boolean;
      }>;
      promoCode?: string;
      paymentMethod: PaymentMethod;
      paymentStatus: PaymentStatus;
      status: OrderStatus;
      notes?: string;
      createdAt?: string;
    }) => authorizedMutation('/api/admin/orders', 'POST', payload),
    [authorizedMutation]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) =>
      authorizedMutation(
        `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
        'PATCH',
        { status }
      ),
    [authorizedMutation]
  );

  const updateTransaction = useCallback(
    (
      trxId: string,
      updates: {
        paymentStatus?: PaymentStatus;
        paymentMethod?: PaymentMethod;
        proofImageUrl?: string;
        referenceNote?: string;
      }
    ) =>
      authorizedMutation(
        `/api/admin/transactions/${encodeURIComponent(trxId)}`,
        'PATCH',
        updates
      ),
    [authorizedMutation]
  );

  // Admin Promos
  const addPromo = useCallback(
    (payload: {
      name: string;
      code: string;
      discountType: PromoDiscountType;
      discountValue: number;
      minPurchase: number;
      startDate: string;
      endDate: string;
      isActive: boolean;
      description?: string;
    }) => authorizedMutation('/api/admin/promos', 'POST', payload),
    [authorizedMutation]
  );

  const updatePromo = useCallback(
    (id: string, updates: Record<string, unknown>) =>
      authorizedMutation(`/api/admin/promos/${encodeURIComponent(id)}`, 'PATCH', updates),
    [authorizedMutation]
  );

  const deletePromo = useCallback(
    (id: string) =>
      authorizedMutation(`/api/admin/promos/${encodeURIComponent(id)}`, 'DELETE'),
    [authorizedMutation]
  );

  // Admin Expenses
  const addExpense = useCallback(
    (payload: {
      date: string;
      category: ExpenseCategory;
      description: string;
      amount: number;
    }) => authorizedMutation('/api/admin/expenses', 'POST', payload),
    [authorizedMutation]
  );

  const deleteExpense = useCallback(
    (id: string) =>
      authorizedMutation(`/api/admin/expenses/${encodeURIComponent(id)}`, 'DELETE'),
    [authorizedMutation]
  );

  // Admin Rental
  const setSlotStatus = useCallback(
    (status: SlotStatus) =>
      authorizedMutation('/api/admin/rental/slot-status', 'PUT', { status }),
    [authorizedMutation]
  );

  const updateRentalPackagePrice = useCallback(
    (packageId: RentalPackageId, price: number) =>
      authorizedMutation('/api/admin/rental/package-price', 'PUT', { packageId, price }),
    [authorizedMutation]
  );

  const addBookingRecord = useCallback(
    (record: Omit<BookingRecord, 'id' | 'createdAt'>) =>
      authorizedMutation('/api/admin/bookings', 'POST', record),
    [authorizedMutation]
  );

  const updateBookingStatus = useCallback(
    (id: string, status: BookingRecordStatus) =>
      authorizedMutation(`/api/admin/bookings/${encodeURIComponent(id)}`, 'PATCH', {
        status,
      }),
    [authorizedMutation]
  );

  const deleteBookingRecord = useCallback(
    (id: string) =>
      authorizedMutation(`/api/admin/bookings/${encodeURIComponent(id)}`, 'DELETE'),
    [authorizedMutation]
  );

  // Profile, Staff & Settings
  const updateOwnProfile = useCallback(
    (payload: { displayName?: string; email?: string; phone?: string }) =>
      authorizedMutation('/api/admin/profile', 'PUT', payload),
    [authorizedMutation]
  );

  const addStaffAccount = useCallback(
    (payload: {
      username: string;
      displayName: string;
      email?: string;
      phone?: string;
      role: AdminRole;
      password: string;
    }) => authorizedMutation('/api/admin/staff', 'POST', payload),
    [authorizedMutation]
  );

  const updateStaffAccount = useCallback(
    (
      username: string,
      updates: { role?: AdminRole; isActive?: boolean; displayName?: string }
    ) =>
      authorizedMutation(
        `/api/admin/staff/${encodeURIComponent(username)}`,
        'PATCH',
        updates
      ),
    [authorizedMutation]
  );

  const deleteStaffAccount = useCallback(
    (username: string) =>
      authorizedMutation(`/api/admin/staff/${encodeURIComponent(username)}`, 'DELETE'),
    [authorizedMutation]
  );

  const updateSettings = useCallback(
    (updates: Partial<StoreSettings>) =>
      authorizedMutation('/api/admin/settings', 'PUT', updates),
    [authorizedMutation]
  );

  const resetStoreDefaults = useCallback(
    () => authorizedMutation('/api/admin/reset', 'POST'),
    [authorizedMutation]
  );

  return (
    <StoreContext.Provider
      value={{
        store,
        workspace,
        workspaceLoading,
        cartItems,
        rentalBooking,
        isCartOpen,
        setIsCartOpen,
        isLoginModalOpen,
        setIsLoginModalOpen,
        isAdminAuthenticated,
        adminUsername,
        adminRole,
        authStatus,
        activeRoute,
        navigateTo,
        refreshAuthStatus,
        refreshAdminWorkspace,
        setupAdmin,
        loginWithCredentials,
        requestPasswordResetOtp,
        resetAdminPasswordWithOtp,
        updateAdminRecoveryPhone,
        changeAdminPassword,
        logoutAdmin,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        submitWebsiteOrder,
        saveRentalBooking,
        clearRentalBooking,
        uploadMenuImage,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        toggleMenuStock,
        addCategory,
        updateCategory,
        deleteCategory,
        adjustMenuStock,
        createAdminOrder,
        updateOrderStatus,
        updateTransaction,
        addPromo,
        updatePromo,
        deletePromo,
        addExpense,
        deleteExpense,
        setSlotStatus,
        updateRentalPackagePrice,
        addBookingRecord,
        updateBookingStatus,
        deleteBookingRecord,
        updateOwnProfile,
        addStaffAccount,
        updateStaffAccount,
        deleteStaffAccount,
        updateSettings,
        resetStoreDefaults,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
