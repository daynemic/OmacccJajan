import fs from 'node:fs';
import path from 'node:path';
import {
  createInitialAdminOperationalData,
  INITIAL_CATEGORIES,
  INITIAL_STORE_STATE,
} from '../src/data/catalogData.ts';
import type {
  ActivityLogRecord,
  AdminAccountPublic,
  AdminRole,
  AdminWorkspaceState,
  BookingRecord,
  BookingRecordStatus,
  CategoryItem,
  CustomerRecord,
  ExpenseCategory,
  ExpenseRecord,
  MenuItem,
  OrderItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PromoRecord,
  RentalPackageId,
  SalesChannel,
  SlotStatus,
  StockChangeType,
  StockLogRecord,
  StoreSettings,
  StoreState,
  TransactionRecord,
} from '../src/types/store.ts';
import {
  calculatePromoDiscount,
  getEffectiveMenuPrice,
} from '../src/utils/calculations.ts';
import {
  maskPhoneNumber,
  normalizeAdminPhoneDigits,
  sanitizeImageUrl,
  sanitizePhoneInput,
  sanitizeText,
} from '../src/utils/security.ts';
import {
  constantTimeEqualText,
  hashPassword,
  verifyPassword,
} from './security.ts';

export interface AdminCredentialRecord {
  username: string;
  passwordHash: string;
  recoveryPhone?: string;
  displayName?: string;
  email?: string;
  updatedAt: string;
}

export interface StaffAccountRecord {
  username: string;
  passwordHash: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: AdminRole;
  isActive: boolean;
  updatedAt: string;
}

interface PersistedDatabase {
  store: StoreState;
  adminCredential: AdminCredentialRecord | null;
  staffAccounts: StaffAccountRecord[];
  orders: OrderRecord[];
  transactions: TransactionRecord[];
  customers: CustomerRecord[];
  stockLogs: StockLogRecord[];
  expenses: ExpenseRecord[];
  activityLogs: ActivityLogRecord[];
}

function cloneInitialStore(): StoreState {
  return JSON.parse(JSON.stringify(INITIAL_STORE_STATE)) as StoreState;
}

function normalizeMenuItem(item: MenuItem): MenuItem {
  const stockQuantity =
    typeof item.stockQuantity === 'number' && Number.isFinite(item.stockQuantity)
      ? Math.max(0, Math.round(item.stockQuantity))
      : item.stock === 'Habis'
      ? 0
      : 25;
  const lowStockThreshold =
    typeof item.lowStockThreshold === 'number' && Number.isFinite(item.lowStockThreshold)
      ? Math.max(0, Math.round(item.lowStockThreshold))
      : 6;
  const costPrice =
    typeof item.costPrice === 'number' && Number.isFinite(item.costPrice)
      ? Math.max(0, Math.round(item.costPrice))
      : Math.round(item.price * 0.52);

  return {
    ...item,
    stockQuantity,
    lowStockThreshold,
    costPrice,
    isActive: item.isActive !== false,
  };
}

function makeCategorySlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `cat-${Date.now()}`
  );
}

export function createStoreService(dataFilePath?: string) {
  const resolvedPath =
    dataFilePath ?? path.resolve(process.cwd(), 'data', 'store.json');
  const dataDir = path.dirname(resolvedPath);

  function buildFreshDb(): PersistedDatabase {
    const initialStore = cloneInitialStore();
    initialStore.menuItems = initialStore.menuItems.map(normalizeMenuItem);
    const ops = createInitialAdminOperationalData();
    initialStore.promos = ops.promos;
    return {
      store: initialStore,
      adminCredential: null,
      staffAccounts: [],
      orders: ops.orders,
      transactions: ops.transactions,
      customers: ops.customers,
      stockLogs: ops.stockLogs,
      expenses: ops.expenses,
      activityLogs: ops.activityLogs,
    };
  }

  function readDb(): PersistedDatabase {
    try {
      if (!fs.existsSync(resolvedPath)) {
        const fresh = buildFreshDb();
        writeDb(fresh);
        return fresh;
      }
      const raw = fs.readFileSync(resolvedPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
      const fresh = buildFreshDb();

      const rawMenu =
        Array.isArray(parsed.store?.menuItems) && parsed.store.menuItems.length > 0
          ? parsed.store.menuItems
          : fresh.store.menuItems;

      const rawCategories =
        Array.isArray(parsed.store?.categories) && parsed.store.categories.length > 0
          ? parsed.store.categories
          : INITIAL_CATEGORIES;

      const savedRental = Array.isArray(parsed.store?.rentalPackages)
        ? parsed.store.rentalPackages
        : [];
      const rentalById = new Map(savedRental.map((p) => [p.id, p]));
      const rentalPackages =
        savedRental.length === 0
          ? fresh.store.rentalPackages
          : fresh.store.rentalPackages.map((defPkg) => rentalById.get(defPkg.id) ?? defPkg);

      return {
        store: {
          menuItems: rawMenu.map(normalizeMenuItem),
          categories: [...rawCategories].sort((a, b) => a.sortOrder - b.sortOrder),
          rentalPackages,
          bookingRecords: Array.isArray(parsed.store?.bookingRecords)
            ? parsed.store.bookingRecords
            : fresh.store.bookingRecords,
          promos: Array.isArray(parsed.store?.promos)
            ? parsed.store.promos
            : fresh.store.promos,
          settings: {
            ...fresh.store.settings,
            ...(parsed.store?.settings ?? {}),
          },
        },
        adminCredential:
          parsed.adminCredential &&
          typeof parsed.adminCredential.username === 'string' &&
          typeof parsed.adminCredential.passwordHash === 'string'
            ? parsed.adminCredential
            : null,
        staffAccounts: Array.isArray(parsed.staffAccounts) ? parsed.staffAccounts : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : fresh.orders,
        transactions: Array.isArray(parsed.transactions)
          ? parsed.transactions
          : fresh.transactions,
        customers: Array.isArray(parsed.customers) ? parsed.customers : fresh.customers,
        stockLogs: Array.isArray(parsed.stockLogs) ? parsed.stockLogs : fresh.stockLogs,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : fresh.expenses,
        activityLogs: Array.isArray(parsed.activityLogs)
          ? parsed.activityLogs
          : fresh.activityLogs,
      };
    } catch {
      return buildFreshDb();
    }
  }

  function writeDb(nextDb: PersistedDatabase): void {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmpPath = `${resolvedPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextDb, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, resolvedPath);
  }

  let db: PersistedDatabase = readDb();

  function logActivity(
    actor: string,
    role: AdminRole,
    action: string,
    module: string,
    detail: string
  ): void {
    const entry: ActivityLogRecord = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actor,
      role,
      action,
      module,
      detail,
      createdAt: new Date().toISOString(),
    };
    db.activityLogs = [entry, ...db.activityLogs].slice(0, 250);
  }

  function getEnvAdmin(): { username: string; password: string } | null {
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (!envPassword) return null;
    const envUsername = (process.env.ADMIN_USERNAME?.trim() || 'admin').toLowerCase();
    return { username: envUsername, password: envPassword };
  }

  function getAuthStatus() {
    const envAdmin = getEnvAdmin();
    const recoveryPhone = envAdmin ? null : db.adminCredential?.recoveryPhone ?? null;
    return {
      envManaged: Boolean(envAdmin),
      initialized: Boolean(envAdmin || db.adminCredential),
      adminUsername: envAdmin
        ? envAdmin.username
        : db.adminCredential?.username ?? null,
      hasRecoveryPhone: Boolean(recoveryPhone && normalizeAdminPhoneDigits(recoveryPhone)),
      maskedRecoveryPhone: recoveryPhone ? maskPhoneNumber(recoveryPhone) : null,
    };
  }

  function getStaffAccountsPublic(): AdminAccountPublic[] {
    const list: AdminAccountPublic[] = [];
    if (db.adminCredential) {
      list.push({
        username: db.adminCredential.username,
        displayName: db.adminCredential.displayName || 'Owner Utama',
        email: db.adminCredential.email,
        phone: db.adminCredential.recoveryPhone,
        role: 'owner',
        isActive: true,
        isPrimaryOwner: true,
        updatedAt: db.adminCredential.updatedAt,
      });
    }
    for (const s of db.staffAccounts) {
      list.push({
        username: s.username,
        displayName: s.displayName,
        email: s.email,
        phone: s.phone,
        role: s.role,
        isActive: s.isActive,
        isPrimaryOwner: false,
        updatedAt: s.updatedAt,
      });
    }
    return list;
  }

  function claimInitialAdmin(
    username: string,
    password: string,
    recoveryPhone?: string
  ): { ok: true; username: string; role: AdminRole } | { ok: false; status: number; error: string } {
    if (getEnvAdmin()) {
      return {
        ok: false,
        status: 409,
        error: 'Akun admin dikelola oleh environment secret server.',
      };
    }
    if (db.adminCredential) {
      return {
        ok: false,
        status: 409,
        error: 'Akun admin sudah dibuat sebelumnya. Silakan login.',
      };
    }

    const cleanPhone = recoveryPhone ? sanitizePhoneInput(recoveryPhone) : '';
    const cleanUser = username.trim().toLowerCase();
    db = {
      ...db,
      adminCredential: {
        username: cleanUser,
        passwordHash: hashPassword(password),
        displayName: 'Owner Utama',
        ...(cleanPhone ? { recoveryPhone: cleanPhone } : {}),
        updatedAt: new Date().toISOString(),
      },
    };
    logActivity(cleanUser, 'owner', 'Aktivasi Admin', 'Keamanan', 'Akun owner utama pertama kali diaktifkan.');
    writeDb(db);
    return { ok: true, username: cleanUser, role: 'owner' };
  }

  function verifyAdminLogin(
    identifier: string,
    password: string
  ): { ok: boolean; username?: string; role?: AdminRole } {
    const cleanInput = identifier.trim().toLowerCase();
    const envAdmin = getEnvAdmin();
    if (envAdmin) {
      const userMatch = constantTimeEqualText(cleanInput, envAdmin.username);
      const passMatch = constantTimeEqualText(password, envAdmin.password);
      if (userMatch && passMatch) {
        return { ok: true, username: envAdmin.username, role: 'owner' };
      }
      // Also allow secondary active staff logins even if env admin exists
    }

    if (db.adminCredential) {
      const ownerMatchesName = constantTimeEqualText(cleanInput, db.adminCredential.username);
      const ownerMatchesEmail =
        Boolean(db.adminCredential.email) &&
        constantTimeEqualText(cleanInput, db.adminCredential.email!.toLowerCase());
      if (
        (ownerMatchesName || ownerMatchesEmail) &&
        verifyPassword(password, db.adminCredential.passwordHash)
      ) {
        return { ok: true, username: db.adminCredential.username, role: 'owner' };
      }
    }

    for (const staff of db.staffAccounts) {
      if (!staff.isActive) continue;
      const matchName = constantTimeEqualText(cleanInput, staff.username);
      const matchEmail =
        Boolean(staff.email) && constantTimeEqualText(cleanInput, staff.email!.toLowerCase());
      if ((matchName || matchEmail) && verifyPassword(password, staff.passwordHash)) {
        return { ok: true, username: staff.username, role: staff.role };
      }
    }

    return { ok: false };
  }

  function changeAdminPassword(
    actorUsername: string,
    currentPassword: string,
    newPassword: string
  ): { ok: true } | { ok: false; status: number; error: string } {
    const envAdmin = getEnvAdmin();
    if (envAdmin && constantTimeEqualText(actorUsername, envAdmin.username)) {
      return {
        ok: false,
        status: 409,
        error:
          'Password admin utama dikelola lewat environment secret (ADMIN_PASSWORD). Ubah melalui Settings -> Secrets.',
      };
    }

    if (db.adminCredential && constantTimeEqualText(actorUsername, db.adminCredential.username)) {
      if (!verifyPassword(currentPassword, db.adminCredential.passwordHash)) {
        return { ok: false, status: 401, error: 'Password saat ini tidak sesuai.' };
      }
      db.adminCredential = {
        ...db.adminCredential,
        passwordHash: hashPassword(newPassword),
        updatedAt: new Date().toISOString(),
      };
      logActivity(actorUsername, 'owner', 'Ganti Password', 'Keamanan', 'Password admin diperbarui.');
      writeDb(db);
      return { ok: true };
    }

    const staffIdx = db.staffAccounts.findIndex((s) =>
      constantTimeEqualText(actorUsername, s.username)
    );
    if (staffIdx >= 0) {
      const target = db.staffAccounts[staffIdx];
      if (!verifyPassword(currentPassword, target.passwordHash)) {
        return { ok: false, status: 401, error: 'Password saat ini tidak sesuai.' };
      }
      db.staffAccounts[staffIdx] = {
        ...target,
        passwordHash: hashPassword(newPassword),
        updatedAt: new Date().toISOString(),
      };
      logActivity(actorUsername, target.role, 'Ganti Password', 'Keamanan', 'Password akun diperbarui.');
      writeDb(db);
      return { ok: true };
    }

    return { ok: false, status: 400, error: 'Akun admin tidak ditemukan.' };
  }

  function updateOwnProfile(
    actorUsername: string,
    actorRole: AdminRole,
    updates: { displayName?: string; email?: string; phone?: string }
  ): { ok: true; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const nowIso = new Date().toISOString();
    if (db.adminCredential && constantTimeEqualText(actorUsername, db.adminCredential.username)) {
      db.adminCredential = {
        ...db.adminCredential,
        ...(updates.displayName ? { displayName: updates.displayName } : {}),
        ...(updates.email !== undefined ? { email: updates.email || undefined } : {}),
        ...(updates.phone ? { recoveryPhone: updates.phone } : {}),
        updatedAt: nowIso,
      };
      logActivity(actorUsername, actorRole, 'Update Profil', 'Pengaturan Admin', 'Profil admin utama diperbarui.');
      writeDb(db);
      return { ok: true, workspace: getAdminWorkspace() };
    }

    const idx = db.staffAccounts.findIndex((s) => s.username === actorUsername);
    if (idx < 0) {
      return { ok: false, status: 404, error: 'Profil akun tidak ditemukan.' };
    }
    db.staffAccounts[idx] = {
      ...db.staffAccounts[idx],
      ...(updates.displayName ? { displayName: updates.displayName } : {}),
      ...(updates.email !== undefined ? { email: updates.email || undefined } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone || undefined } : {}),
      updatedAt: nowIso,
    };
    logActivity(actorUsername, actorRole, 'Update Profil', 'Pengaturan Admin', 'Profil akun diperbarui.');
    writeDb(db);
    return { ok: true, workspace: getAdminWorkspace() };
  }

  function addStaffAccount(
    actor: string,
    payload: {
      username: string;
      displayName: string;
      email?: string;
      phone?: string;
      role: AdminRole;
      password: string;
    }
  ): { ok: true; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const cleanUser = payload.username.trim().toLowerCase();
    if (
      db.adminCredential?.username === cleanUser ||
      db.staffAccounts.some((s) => s.username === cleanUser)
    ) {
      return { ok: false, status: 409, error: 'Username tersebut sudah digunakan.' };
    }
    const newStaff: StaffAccountRecord = {
      username: cleanUser,
      passwordHash: hashPassword(payload.password),
      displayName: payload.displayName,
      ...(payload.email ? { email: payload.email.toLowerCase() } : {}),
      ...(payload.phone ? { phone: payload.phone } : {}),
      role: payload.role,
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
    db.staffAccounts = [...db.staffAccounts, newStaff];
    logActivity(actor, 'owner', 'Tambah Akun', 'Pengaturan Admin', `Menambahkan akun ${cleanUser} (${payload.role}).`);
    writeDb(db);
    return { ok: true, workspace: getAdminWorkspace() };
  }

  function updateStaffAccount(
    actor: string,
    targetUsername: string,
    updates: { role?: AdminRole; isActive?: boolean; displayName?: string }
  ): { ok: true; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const cleanTarget = targetUsername.trim().toLowerCase();
    if (db.adminCredential?.username === cleanTarget) {
      return { ok: false, status: 400, error: 'Akun Owner utama tidak dapat dinonaktifkan.' };
    }
    const idx = db.staffAccounts.findIndex((s) => s.username === cleanTarget);
    if (idx < 0) {
      return { ok: false, status: 404, error: 'Akun staf tidak ditemukan.' };
    }
    db.staffAccounts[idx] = {
      ...db.staffAccounts[idx],
      ...(updates.role ? { role: updates.role } : {}),
      ...(updates.isActive !== undefined ? { isActive: updates.isActive } : {}),
      ...(updates.displayName ? { displayName: updates.displayName } : {}),
      updatedAt: new Date().toISOString(),
    };
    logActivity(actor, 'owner', 'Ubah Hak Akses', 'Pengaturan Admin', `Memperbarui akun ${cleanTarget}.`);
    writeDb(db);
    return { ok: true, workspace: getAdminWorkspace() };
  }

  function deleteStaffAccount(
    actor: string,
    targetUsername: string
  ): { ok: true; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const cleanTarget = targetUsername.trim().toLowerCase();
    if (db.adminCredential?.username === cleanTarget) {
      return { ok: false, status: 400, error: 'Akun Owner utama tidak boleh dihapus.' };
    }
    const before = db.staffAccounts.length;
    db.staffAccounts = db.staffAccounts.filter((s) => s.username !== cleanTarget);
    if (db.staffAccounts.length === before) {
      return { ok: false, status: 404, error: 'Akun staf tidak ditemukan.' };
    }
    logActivity(actor, 'owner', 'Hapus Akun', 'Pengaturan Admin', `Menghapus akun staf ${cleanTarget}.`);
    writeDb(db);
    return { ok: true, workspace: getAdminWorkspace() };
  }

  function verifyRecoveryIdentity(
    username: string,
    phone: string
  ): { ok: true; username: string; phone: string } | { ok: false; status: number; error: string } {
    if (getEnvAdmin()) {
      return {
        ok: false,
        status: 409,
        error:
          'Akun admin dikelola via Environment Secret (ADMIN_PASSWORD). Ubah password langsung lewat konfigurasi .env server.',
      };
    }
    if (!db.adminCredential) {
      return { ok: false, status: 409, error: 'Akun admin belum dibuat.' };
    }
    if (!db.adminCredential.recoveryPhone) {
      return {
        ok: false,
        status: 400,
        error: 'Nomor WhatsApp pemulihan belum didaftarkan pada akun admin.',
      };
    }

    const cleanUser = username.trim().toLowerCase();
    const providedDigits = normalizeAdminPhoneDigits(phone);
    const storedDigits = normalizeAdminPhoneDigits(db.adminCredential.recoveryPhone);
    const userMatch = constantTimeEqualText(cleanUser, db.adminCredential.username);
    const phoneMatch =
      Boolean(providedDigits) &&
      Boolean(storedDigits) &&
      constantTimeEqualText(providedDigits, storedDigits);

    if (!userMatch || !phoneMatch) {
      return {
        ok: false,
        status: 401,
        error: 'Username atau nomor WhatsApp admin tidak sesuai.',
      };
    }

    return {
      ok: true,
      username: db.adminCredential.username,
      phone: db.adminCredential.recoveryPhone,
    };
  }

  function resetAdminPasswordWithOtp(
    username: string,
    newPassword: string
  ): { ok: true; username: string } | { ok: false; status: number; error: string } {
    if (getEnvAdmin()) {
      return {
        ok: false,
        status: 409,
        error: 'Akun admin dikelola via Environment Secret server.',
      };
    }
    const cred = db.adminCredential;
    if (!cred) {
      return { ok: false, status: 400, error: 'Akun admin belum diinisialisasi.' };
    }
    const cleanUser = username.trim().toLowerCase();
    if (!constantTimeEqualText(cleanUser, cred.username)) {
      return { ok: false, status: 401, error: 'Akun admin tidak ditemukan.' };
    }
    db.adminCredential = {
      ...cred,
      passwordHash: hashPassword(newPassword),
      updatedAt: new Date().toISOString(),
    };
    logActivity(cred.username, 'owner', 'Reset Password OTP', 'Keamanan', 'Password admin direset menggunakan OTP WhatsApp.');
    writeDb(db);
    return { ok: true, username: cred.username };
  }

  function updateAdminRecoveryPhone(
    recoveryPhone: string
  ):
    | { ok: true; maskedRecoveryPhone: string }
    | { ok: false; status: number; error: string } {
    if (getEnvAdmin()) {
      return { ok: false, status: 409, error: 'Akun admin dikelola via Environment Secret server.' };
    }
    const cred = db.adminCredential;
    if (!cred) {
      return { ok: false, status: 400, error: 'Akun admin belum diinisialisasi.' };
    }
    const cleanPhone = sanitizePhoneInput(recoveryPhone);
    if (!cleanPhone || !normalizeAdminPhoneDigits(cleanPhone)) {
      return { ok: false, status: 400, error: 'Nomor WhatsApp admin tidak valid.' };
    }
    db.adminCredential = {
      ...cred,
      recoveryPhone: cleanPhone,
      updatedAt: new Date().toISOString(),
    };
    logActivity(cred.username, 'owner', 'Update Nomor OTP', 'Keamanan', 'Nomor WhatsApp pemulihan diperbarui.');
    writeDb(db);
    return { ok: true, maskedRecoveryPhone: maskPhoneNumber(cleanPhone) };
  }

  function getPublicStore(): StoreState {
    return db.store;
  }

  function getAdminWorkspace(): AdminWorkspaceState {
    return {
      orders: db.orders,
      transactions: db.transactions,
      customers: db.customers,
      stockLogs: db.stockLogs,
      promos: db.store.promos,
      expenses: db.expenses,
      staffAccounts: getStaffAccountsPublic(),
      activityLogs: db.activityLogs,
    };
  }

  function getAllowedCategorySet(): Set<string> {
    return new Set(db.store.categories.map((c) => c.name));
  }

  // ===== MENU MANAGEMENT =====
  function addMenuItem(
    item: Omit<MenuItem, 'id'>,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): StoreState {
    const id = `menu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const normalized = normalizeMenuItem({ ...item, id });
    db.store = {
      ...db.store,
      menuItems: [normalized, ...db.store.menuItems],
    };
    logActivity(actor, role, 'Tambah Menu', 'Manajemen Menu', `Menambahkan menu "${normalized.name}".`);
    writeDb(db);
    return db.store;
  }

  function updateMenuItem(
    id: string,
    updates: Partial<Omit<MenuItem, 'id'>>,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { found: boolean; store: StoreState } {
    const target = db.store.menuItems.find((m) => m.id === id);
    if (!target) return { found: false, store: db.store };
    const updated = normalizeMenuItem({ ...target, ...updates });
    db.store = {
      ...db.store,
      menuItems: db.store.menuItems.map((m) => (m.id === id ? updated : m)),
    };
    logActivity(actor, role, 'Edit Menu', 'Manajemen Menu', `Memperbarui menu "${updated.name}".`);
    writeDb(db);
    return { found: true, store: db.store };
  }

  function deleteMenuItem(
    id: string,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { found: boolean; store: StoreState } {
    const target = db.store.menuItems.find((m) => m.id === id);
    if (!target) return { found: false, store: db.store };
    db.store = {
      ...db.store,
      menuItems: db.store.menuItems.filter((m) => m.id !== id),
    };
    logActivity(actor, role, 'Hapus Menu', 'Manajemen Menu', `Menghapus menu "${target.name}".`);
    writeDb(db);
    return { found: true, store: db.store };
  }

  function toggleMenuStock(
    id: string,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { found: boolean; store: StoreState } {
    const target = db.store.menuItems.find((m) => m.id === id);
    if (!target) return { found: false, store: db.store };
    const nextStock = target.stock === 'Tersedia' ? 'Habis' : 'Tersedia';
    db.store = {
      ...db.store,
      menuItems: db.store.menuItems.map((m) =>
        m.id === id
          ? {
              ...m,
              stock: nextStock,
              stockQuantity:
                nextStock === 'Tersedia' && (m.stockQuantity ?? 0) === 0 ? 15 : m.stockQuantity,
            }
          : m
      ),
    };
    logActivity(actor, role, 'Toggle Stok', 'Manajemen Menu', `Stok "${target.name}" diubah menjadi ${nextStock}.`);
    writeDb(db);
    return { found: true, store: db.store };
  }

  // ===== CATEGORY MANAGEMENT =====
  function addCategory(
    payload: { name: string; description: string; image: string; sortOrder?: number; isActive?: boolean },
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { ok: true; store: StoreState } | { ok: false; error: string } {
    if (
      db.store.categories.some(
        (c) => c.name.toLowerCase() === payload.name.trim().toLowerCase()
      )
    ) {
      return { ok: false, error: 'Kategori dengan nama tersebut sudah ada.' };
    }
    const maxOrder = db.store.categories.reduce((m, c) => Math.max(m, c.sortOrder), 0);
    const cat: CategoryItem = {
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: payload.name,
      slug: makeCategorySlug(payload.name),
      description: payload.description,
      image: payload.image,
      sortOrder: payload.sortOrder ?? maxOrder + 1,
      isActive: payload.isActive !== false,
      isDefault: false,
    };
    db.store = {
      ...db.store,
      categories: [...db.store.categories, cat].sort((a, b) => a.sortOrder - b.sortOrder),
    };
    logActivity(actor, role, 'Tambah Kategori', 'Manajemen Kategori', `Menambahkan kategori "${cat.name}".`);
    writeDb(db);
    return { ok: true, store: db.store };
  }

  function updateCategory(
    id: string,
    updates: Partial<Omit<CategoryItem, 'id'>>,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { ok: true; store: StoreState } | { ok: false; status: number; error: string } {
    const existing = db.store.categories.find((c) => c.id === id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Kategori tidak ditemukan.' };
    }
    if (
      updates.name &&
      db.store.categories.some(
        (c) => c.id !== id && c.name.toLowerCase() === updates.name!.toLowerCase()
      )
    ) {
      return { ok: false, status: 400, error: 'Nama kategori sudah digunakan.' };
    }

    const oldName = existing.name;
    const nextCat: CategoryItem = {
      ...existing,
      ...updates,
      slug: updates.name ? makeCategorySlug(updates.name) : existing.slug,
    };

    const nextCategories = db.store.categories
      .map((c) => (c.id === id ? nextCat : c))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const nextMenus =
      updates.name && updates.name !== oldName
        ? db.store.menuItems.map((m) =>
            m.category === oldName ? { ...m, category: updates.name! } : m
          )
        : db.store.menuItems;

    db.store = {
      ...db.store,
      categories: nextCategories,
      menuItems: nextMenus,
    };
    logActivity(actor, role, 'Edit Kategori', 'Manajemen Kategori', `Memperbarui kategori "${nextCat.name}".`);
    writeDb(db);
    return { ok: true, store: db.store };
  }

  function deleteCategory(
    id: string,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { ok: true; store: StoreState } | { ok: false; status: number; error: string } {
    const existing = db.store.categories.find((c) => c.id === id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Kategori tidak ditemukan.' };
    }
    const usedByMenu = db.store.menuItems.some((m) => m.category === existing.name);
    if (existing.isDefault || usedByMenu) {
      return {
        ok: false,
        status: 400,
        error: existing.isDefault
          ? 'Kategori bawaan tidak dapat dihapus (nonaktifkan saja jika ingin disembunyikan).'
          : 'Kategori masih memiliki produk menu. Pindahkan atau hapus menu terkait terlebih dahulu.',
      };
    }
    db.store = {
      ...db.store,
      categories: db.store.categories.filter((c) => c.id !== id),
    };
    logActivity(actor, role, 'Hapus Kategori', 'Manajemen Kategori', `Menghapus kategori "${existing.name}".`);
    writeDb(db);
    return { ok: true, store: db.store };
  }

  // ===== STOCK MANAGEMENT =====
  function adjustStockInternal(
    menuItemId: string,
    type: StockChangeType,
    quantityValue: number,
    reason: string,
    actor: string
  ): boolean {
    const idx = db.store.menuItems.findIndex((m) => m.id === menuItemId);
    if (idx < 0) return false;
    const target = normalizeMenuItem(db.store.menuItems[idx]);
    const prevQty = target.stockQuantity ?? 0;

    let newQty = prevQty;
    if (type === 'Tambah' || type === 'Pembatalan') {
      newQty = prevQty + Math.max(0, Math.round(quantityValue));
    } else if (type === 'Kurangi' || type === 'Penjualan') {
      newQty = Math.max(0, prevQty - Math.max(0, Math.round(quantityValue)));
    } else if (type === 'Edit') {
      newQty = Math.max(0, Math.round(quantityValue));
    }
    const delta = newQty - prevQty;
    if (delta === 0 && type !== 'Edit') return true;

    const updatedItem: MenuItem = {
      ...target,
      stockQuantity: newQty,
      stock: newQty <= 0 ? 'Habis' : 'Tersedia',
    };
    const nextMenus = [...db.store.menuItems];
    nextMenus[idx] = updatedItem;
    db.store = { ...db.store, menuItems: nextMenus };

    const log: StockLogRecord = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: target.id,
      menuItemName: target.name,
      type,
      delta,
      previousStock: prevQty,
      newStock: newQty,
      reason: sanitizeText(reason, 180) || `${type} stok`,
      actor,
      createdAt: new Date().toISOString(),
    };
    db.stockLogs = [log, ...db.stockLogs].slice(0, 400);
    return true;
  }

  function adjustMenuStock(
    menuItemId: string,
    payload: { type: 'Tambah' | 'Kurangi' | 'Edit'; quantity: number; reason: string; lowStockThreshold?: number },
    actor: string,
    role: AdminRole
  ): { ok: true; store: StoreState; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const idx = db.store.menuItems.findIndex((m) => m.id === menuItemId);
    if (idx < 0) {
      return { ok: false, status: 404, error: 'Menu tidak ditemukan.' };
    }
    if (!Number.isFinite(payload.quantity) || payload.quantity < 0) {
      return { ok: false, status: 400, error: 'Jumlah stok harus berupa angka valid (>= 0).' };
    }
    if (payload.lowStockThreshold !== undefined) {
      const nextMenus = [...db.store.menuItems];
      nextMenus[idx] = {
        ...nextMenus[idx],
        lowStockThreshold: Math.max(0, Math.round(payload.lowStockThreshold)),
      };
      db.store = { ...db.store, menuItems: nextMenus };
    }
    adjustStockInternal(menuItemId, payload.type, payload.quantity, payload.reason, actor);
    const itemName = db.store.menuItems[idx]?.name ?? menuItemId;
    logActivity(actor, role, `Stok (${payload.type})`, 'Manajemen Stok', `${itemName}: ${payload.reason || payload.type}`);
    writeDb(db);
    return { ok: true, store: db.store, workspace: getAdminWorkspace() };
  }

  // ===== ORDERS & PAYMENTS & CUSTOMERS =====
  function upsertCustomerFromOrder(customerName: string, customerPhone?: string) {
    const cleanPhone = customerPhone ? sanitizePhoneInput(customerPhone) : '';
    const phoneDigits = cleanPhone ? normalizeAdminPhoneDigits(cleanPhone) : '';
    const existing = db.customers.find((c) => {
      if (phoneDigits && c.phone && normalizeAdminPhoneDigits(c.phone) === phoneDigits) {
        return true;
      }
      return c.name.trim().toLowerCase() === customerName.trim().toLowerCase();
    });
    if (!existing) {
      const cust: CustomerRecord = {
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: customerName,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        createdAt: new Date().toISOString(),
      };
      db.customers = [cust, ...db.customers];
    } else if (!existing.phone && cleanPhone) {
      db.customers = db.customers.map((c) =>
        c.id === existing.id ? { ...c, phone: cleanPhone } : c
      );
    }
  }

  function applyOrderStockSideEffects(order: OrderRecord, actor: string): OrderRecord {
    const shouldDeduct =
      order.status === 'Dikonfirmasi' ||
      order.status === 'Sedang diproses' ||
      order.status === 'Siap diambil' ||
      order.status === 'Selesai';

    if (shouldDeduct && !order.stockDeducted) {
      for (const item of order.items) {
        if (item.menuItemId && !item.isRental) {
          adjustStockInternal(
            item.menuItemId,
            'Penjualan',
            item.quantity,
            `Pesanan ${order.id}`,
            actor
          );
        }
      }
      return { ...order, stockDeducted: true };
    }

    if (order.status === 'Dibatalkan' && order.stockDeducted) {
      for (const item of order.items) {
        if (item.menuItemId && !item.isRental) {
          adjustStockInternal(
            item.menuItemId,
            'Pembatalan',
            item.quantity,
            `Pembatalan pesanan ${order.id}`,
            actor
          );
        }
      }
      return { ...order, stockDeducted: false };
    }

    return order;
  }

  function createOrder(
    payload: {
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
    },
    actor: string,
    role: AdminRole,
    enforceCatalogPrices = false
  ):
    | { ok: true; order: OrderRecord; store: StoreState; workspace: AdminWorkspaceState }
    | { ok: false; status: number; error: string } {
    if (!Array.isArray(payload.items) || payload.items.length === 0) {
      return { ok: false, status: 400, error: 'Pesanan minimal harus memiliki 1 item.' };
    }

    const normalizedItems: OrderItem[] = [];
    for (const rawItem of payload.items) {
      const qty = Math.max(1, Math.min(99, Math.round(Number(rawItem.quantity) || 1)));
      if (rawItem.menuItemId) {
        const menu = db.store.menuItems.find((m) => m.id === rawItem.menuItemId);
        if (menu) {
          const unitPrice = enforceCatalogPrices
            ? getEffectiveMenuPrice(menu)
            : Number.isFinite(rawItem.unitPrice) && Number(rawItem.unitPrice) >= 0
            ? Math.round(Number(rawItem.unitPrice))
            : getEffectiveMenuPrice(menu);
          const costPrice = menu.costPrice ?? Math.round(unitPrice * 0.52);
          normalizedItems.push({
            menuItemId: menu.id,
            name: menu.name,
            category: menu.category,
            quantity: qty,
            unitPrice,
            costPrice,
            subtotal: unitPrice * qty,
          });
          continue;
        }
      }

      if (enforceCatalogPrices && !rawItem.isRental) {
        return { ok: false, status: 400, error: 'Menu yang dipesan tidak ditemukan di katalog.' };
      }

      const name = sanitizeText(rawItem.name, 100);
      const unitPrice = Math.max(0, Math.round(Number(rawItem.unitPrice) || 0));
      if (!name) {
        return { ok: false, status: 400, error: 'Nama item pesanan wajib diisi.' };
      }
      normalizedItems.push({
        name,
        category: sanitizeText(rawItem.category, 60) || 'Lainnya',
        quantity: qty,
        unitPrice,
        costPrice: rawItem.isRental ? 0 : Math.round(unitPrice * 0.5),
        subtotal: unitPrice * qty,
        ...(rawItem.isRental ? { isRental: true } : {}),
      });
    }

    const subtotal = normalizedItems.reduce((s, it) => s + it.subtotal, 0);
    let discountAmount = 0;
    let appliedCode: string | undefined;

    if (payload.promoCode && payload.promoCode.trim()) {
      const cleanCode = payload.promoCode.trim().toUpperCase();
      const promo = db.store.promos.find((p) => p.code.toUpperCase() === cleanCode);
      const calc = calculatePromoDiscount(subtotal, promo);
      if (!calc.valid) {
        return { ok: false, status: 400, error: calc.reason || 'Kode voucher tidak berlaku.' };
      }
      discountAmount = calc.discountAmount;
      appliedCode = cleanCode;
    }

    const totalAmount = Math.max(0, subtotal - discountAmount);
    const nowIso = payload.createdAt && !Number.isNaN(Date.parse(payload.createdAt))
      ? new Date(payload.createdAt).toISOString()
      : new Date().toISOString();
    const orderId = `ORD-${nowIso.slice(0, 10).replace(/-/g, '')}-${String(
      Math.floor(1000 + Math.random() * 9000)
    )}`;

    let newOrder: OrderRecord = {
      id: orderId,
      customerName: payload.customerName,
      ...(payload.customerPhone ? { customerPhone: payload.customerPhone } : {}),
      channel: payload.channel,
      items: normalizedItems,
      subtotal,
      discountAmount,
      ...(appliedCode ? { promoCode: appliedCode } : {}),
      totalAmount,
      status: payload.status,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      ...(payload.notes ? { notes: payload.notes } : {}),
      stockDeducted: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    newOrder = applyOrderStockSideEffects(newOrder, actor);
    db.orders = [newOrder, ...db.orders];

    const trx: TransactionRecord = {
      id: `TRX-${nowIso.slice(0, 10).replace(/-/g, '')}-${String(
        Math.floor(1000 + Math.random() * 9000)
      )}`,
      orderId: newOrder.id,
      customerName: newOrder.customerName,
      ...(newOrder.customerPhone ? { customerPhone: newOrder.customerPhone } : {}),
      channel: newOrder.channel,
      amount: newOrder.totalAmount,
      paymentMethod: newOrder.paymentMethod,
      paymentStatus: newOrder.paymentStatus,
      referenceNote:
        newOrder.paymentStatus === 'Berhasil'
          ? `Dicatat lunas (${newOrder.paymentMethod})`
          : `Pembayaran ${newOrder.paymentMethod}`,
      ...(newOrder.paymentStatus === 'Berhasil'
        ? { verifiedBy: actor, paidAt: nowIso }
        : {}),
      createdAt: nowIso,
    };
    db.transactions = [trx, ...db.transactions];

    upsertCustomerFromOrder(newOrder.customerName, newOrder.customerPhone);
    logActivity(
      actor,
      role,
      'Pesanan Baru',
      'Manajemen Pesanan',
      `${newOrder.id} (${newOrder.channel}) an. ${newOrder.customerName}`
    );
    writeDb(db);
    return { ok: true, order: newOrder, store: db.store, workspace: getAdminWorkspace() };
  }

  function updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    actor: string,
    role: AdminRole
  ): { ok: true; store: StoreState; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const idx = db.orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      return { ok: false, status: 404, error: 'Pesanan tidak ditemukan.' };
    }
    const prev = db.orders[idx];
    const nowIso = new Date().toISOString();
    let nextPaymentStatus = prev.paymentStatus;
    if (status === 'Dibatalkan' && prev.paymentStatus !== 'Refund') {
      nextPaymentStatus = prev.paymentStatus === 'Berhasil' ? 'Refund' : 'Gagal';
    } else if (status === 'Selesai' && prev.paymentStatus === 'Belum dibayar') {
      nextPaymentStatus = 'Berhasil';
    }

    let nextOrder: OrderRecord = {
      ...prev,
      status,
      paymentStatus: nextPaymentStatus,
      updatedAt: nowIso,
    };
    nextOrder = applyOrderStockSideEffects(nextOrder, actor);
    db.orders[idx] = nextOrder;

    // Sync linked transaction
    db.transactions = db.transactions.map((t) =>
      t.orderId === orderId
        ? {
            ...t,
            paymentStatus: nextPaymentStatus,
            ...(nextPaymentStatus === 'Berhasil' && !t.paidAt
              ? { paidAt: nowIso, verifiedBy: actor }
              : {}),
          }
        : t
    );

    logActivity(
      actor,
      role,
      'Ubah Status Pesanan',
      'Manajemen Pesanan',
      `${orderId}: ${prev.status} → ${status}`
    );
    writeDb(db);
    return { ok: true, store: db.store, workspace: getAdminWorkspace() };
  }

  function updateTransaction(
    trxId: string,
    updates: {
      paymentStatus?: PaymentStatus;
      paymentMethod?: PaymentMethod;
      proofImageUrl?: string;
      referenceNote?: string;
    },
    actor: string,
    role: AdminRole
  ): { ok: true; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const idx = db.transactions.findIndex((t) => t.id === trxId);
    if (idx < 0) {
      return { ok: false, status: 404, error: 'Transaksi tidak ditemukan.' };
    }
    const prev = db.transactions[idx];
    const nowIso = new Date().toISOString();
    const nextStatus = updates.paymentStatus ?? prev.paymentStatus;

    db.transactions[idx] = {
      ...prev,
      ...(updates.paymentMethod ? { paymentMethod: updates.paymentMethod } : {}),
      paymentStatus: nextStatus,
      ...(updates.proofImageUrl !== undefined
        ? { proofImageUrl: updates.proofImageUrl || undefined }
        : {}),
      ...(updates.referenceNote !== undefined
        ? { referenceNote: updates.referenceNote || undefined }
        : {}),
      ...(nextStatus === 'Berhasil' ? { verifiedBy: actor, paidAt: nowIso } : {}),
    };

    // Sync order paymentStatus
    db.orders = db.orders.map((o) =>
      o.id === prev.orderId
        ? {
            ...o,
            ...(updates.paymentMethod ? { paymentMethod: updates.paymentMethod } : {}),
            paymentStatus: nextStatus,
            updatedAt: nowIso,
          }
        : o
    );

    logActivity(
      actor,
      role,
      'Update Pembayaran',
      'Transaksi & Pembayaran',
      `${trxId} (${prev.orderId}) status: ${nextStatus}`
    );
    writeDb(db);
    return { ok: true, workspace: getAdminWorkspace() };
  }

  // ===== PROMOS CRUD =====
  function addPromo(
    payload: Omit<PromoRecord, 'id'>,
    actor: string,
    role: AdminRole
  ): { ok: true; store: StoreState; workspace: AdminWorkspaceState } | { ok: false; error: string } {
    if (db.store.promos.some((p) => p.code.toUpperCase() === payload.code.toUpperCase())) {
      return { ok: false, error: 'Kode voucher tersebut sudah ada.' };
    }
    const promo: PromoRecord = {
      ...payload,
      id: `promo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    db.store = { ...db.store, promos: [promo, ...db.store.promos] };
    logActivity(actor, role, 'Buat Promo', 'Promosi & Diskon', `Membuat voucher ${promo.code} (${promo.name}).`);
    writeDb(db);
    return { ok: true, store: db.store, workspace: getAdminWorkspace() };
  }

  function updatePromo(
    id: string,
    updates: Partial<Omit<PromoRecord, 'id'>>,
    actor: string,
    role: AdminRole
  ): { ok: true; store: StoreState; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const existing = db.store.promos.find((p) => p.id === id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Promo tidak ditemukan.' };
    }
    if (
      updates.code &&
      db.store.promos.some(
        (p) => p.id !== id && p.code.toUpperCase() === updates.code!.toUpperCase()
      )
    ) {
      return { ok: false, status: 400, error: 'Kode voucher sudah digunakan promo lain.' };
    }
    db.store = {
      ...db.store,
      promos: db.store.promos.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    };
    logActivity(actor, role, 'Update Promo', 'Promosi & Diskon', `Memperbarui promo ${existing.code}.`);
    writeDb(db);
    return { ok: true, store: db.store, workspace: getAdminWorkspace() };
  }

  function deletePromo(
    id: string,
    actor: string,
    role: AdminRole
  ): { ok: true; store: StoreState; workspace: AdminWorkspaceState } | { ok: false; status: number; error: string } {
    const existing = db.store.promos.find((p) => p.id === id);
    if (!existing) {
      return { ok: false, status: 404, error: 'Promo tidak ditemukan.' };
    }
    db.store = {
      ...db.store,
      promos: db.store.promos.filter((p) => p.id !== id),
    };
    logActivity(actor, role, 'Hapus Promo', 'Promosi & Diskon', `Menghapus promo ${existing.code}.`);
    writeDb(db);
    return { ok: true, store: db.store, workspace: getAdminWorkspace() };
  }

  // ===== EXPENSES CRUD =====
  function addExpense(
    payload: { date: string; category: ExpenseCategory; description: string; amount: number },
    actor: string,
    role: AdminRole
  ): AdminWorkspaceState {
    const entry: ExpenseRecord = {
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: payload.date,
      category: payload.category,
      description: payload.description,
      amount: payload.amount,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    db.expenses = [entry, ...db.expenses];
    logActivity(actor, role, 'Catat Pengeluaran', 'Pengeluaran & Keuntungan', `${payload.category}: Rp${payload.amount.toLocaleString('id-ID')}`);
    writeDb(db);
    return getAdminWorkspace();
  }

  function deleteExpense(
    id: string,
    actor: string,
    role: AdminRole
  ): { found: boolean; workspace: AdminWorkspaceState } {
    const target = db.expenses.find((e) => e.id === id);
    if (!target) return { found: false, workspace: getAdminWorkspace() };
    db.expenses = db.expenses.filter((e) => e.id !== id);
    logActivity(actor, role, 'Hapus Pengeluaran', 'Pengeluaran & Keuntungan', `Menghapus catatan "${target.description}".`);
    writeDb(db);
    return { found: true, workspace: getAdminWorkspace() };
  }

  // ===== RENTAL & SETTINGS =====
  function setSlotStatus(
    status: SlotStatus,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): StoreState {
    db.store = {
      ...db.store,
      settings: { ...db.store.settings, slotStatus: status },
    };
    logActivity(actor, role, 'Update Slot PS', 'PACE PS BOX', `Status slot PS diubah ke ${status}.`);
    writeDb(db);
    return db.store;
  }

  function updateRentalPackagePrice(
    packageId: RentalPackageId,
    price: number,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): StoreState {
    db.store = {
      ...db.store,
      rentalPackages: db.store.rentalPackages.map((pkg) =>
        pkg.id === packageId ? { ...pkg, price: Math.max(0, price) } : pkg
      ),
    };
    logActivity(actor, role, 'Update Tarif PS', 'PACE PS BOX', `Tarif ${packageId} diubah ke Rp${price.toLocaleString('id-ID')}.`);
    writeDb(db);
    return db.store;
  }

  function addBookingRecord(
    record: Omit<BookingRecord, 'id' | 'createdAt'>,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): StoreState {
    const newRecord: BookingRecord = {
      ...record,
      id: `bk-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    db.store = {
      ...db.store,
      bookingRecords: [newRecord, ...db.store.bookingRecords],
    };
    logActivity(actor, role, 'Booking PS', 'PACE PS BOX', `Mencatat booking ${newRecord.packageName} an. ${newRecord.customerName}.`);
    writeDb(db);
    return db.store;
  }

  function updateBookingStatus(
    id: string,
    status: BookingRecordStatus,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { found: boolean; store: StoreState } {
    const exists = db.store.bookingRecords.some((b) => b.id === id);
    if (!exists) return { found: false, store: db.store };
    db.store = {
      ...db.store,
      bookingRecords: db.store.bookingRecords.map((b) =>
        b.id === id ? { ...b, status } : b
      ),
    };
    logActivity(actor, role, 'Status Booking PS', 'PACE PS BOX', `Booking ${id} diubah ke ${status}.`);
    writeDb(db);
    return { found: true, store: db.store };
  }

  function deleteBookingRecord(
    id: string,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): { found: boolean; store: StoreState } {
    const exists = db.store.bookingRecords.some((b) => b.id === id);
    if (!exists) return { found: false, store: db.store };
    db.store = {
      ...db.store,
      bookingRecords: db.store.bookingRecords.filter((b) => b.id !== id),
    };
    logActivity(actor, role, 'Hapus Booking PS', 'PACE PS BOX', `Menghapus booking ${id}.`);
    writeDb(db);
    return { found: true, store: db.store };
  }

  function updateSettings(
    updates: Partial<StoreSettings>,
    actor = 'admin',
    role: AdminRole = 'owner'
  ): StoreState {
    db.store = {
      ...db.store,
      settings: { ...db.store.settings, ...updates },
    };
    logActivity(actor, role, 'Update Konten & Toko', 'Konten Website', 'Pengaturan toko / konten website diperbarui.');
    writeDb(db);
    return db.store;
  }

  function resetStoreDefaults(actor = 'admin', role: AdminRole = 'owner'): StoreState {
    const fresh = buildFreshDb();
    db.store = fresh.store;
    logActivity(actor, role, 'Reset Katalog Default', 'Pengaturan Admin', 'Katalog menu, paket rental, dan konten dikembalikan ke awal.');
    writeDb(db);
    return db.store;
  }

  return {
    getAuthStatus,
    claimInitialAdmin,
    verifyAdminLogin,
    changeAdminPassword,
    updateOwnProfile,
    addStaffAccount,
    updateStaffAccount,
    deleteStaffAccount,
    verifyRecoveryIdentity,
    resetAdminPasswordWithOtp,
    updateAdminRecoveryPhone,
    getPublicStore,
    getAdminWorkspace,
    getAllowedCategorySet,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuStock,
    addCategory,
    updateCategory,
    deleteCategory,
    adjustMenuStock,
    createOrder,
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
    updateSettings,
    resetStoreDefaults,
  };
}
