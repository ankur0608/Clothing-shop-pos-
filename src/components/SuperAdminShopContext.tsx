"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Store } from "lucide-react";

export interface SuperAdminShopItem {
  id: string;
  name: string;
  address: string;
  city: string | null;
  state: string | null;
  pincode: string | null;
  mobile: string;
  email: string | null;
  gstin: string | null;
  currency: string;
  createdAt: string;
  _count?: {
    orders: number;
    products: number;
    returns: number;
    coupons: number;
    admins: number;
  };
}

interface SuperAdminShopContextValue {
  isSuperAdmin: boolean;
  shops: SuperAdminShopItem[];
  selectedShopId: string; // "all" or specific shop.id
  setSelectedShopId: (shopId: string) => void;
  selectedShop: SuperAdminShopItem | null;
  loadingShops: boolean;
  refreshShops: () => Promise<void>;
}

const STORAGE_KEY = "super_admin_selected_shop";

const SuperAdminShopContext = createContext<SuperAdminShopContextValue>({
  isSuperAdmin: false,
  shops: [],
  selectedShopId: "all",
  setSelectedShopId: () => {},
  selectedShop: null,
  loadingShops: false,
  refreshShops: async () => {},
});

export function SuperAdminShopProvider({
  isSuperAdmin,
  children,
}: {
  isSuperAdmin: boolean;
  children: React.ReactNode;
}) {
  const [shops, setShops] = useState<SuperAdminShopItem[]>([]);
  const [selectedShopId, setSelectedShopIdState] = useState<string>("all");
  const [loadingShops, setLoadingShops] = useState<boolean>(isSuperAdmin);

  const setSelectedShopId = useCallback(
    (shopId: string) => {
      const next = shopId && shopId.trim() ? shopId.trim() : "all";
      setSelectedShopIdState(next);
      if (isSuperAdmin && typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
    },
    [isSuperAdmin]
  );

  const loadShops = useCallback(async (): Promise<SuperAdminShopItem[] | null> => {
    if (!isSuperAdmin) return null;
    try {
      const res = await fetch("/api/admin/shops", { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data.shops) ? data.shops : null;
    } catch (err) {
      console.error("Failed to fetch shops list:", err);
      return null;
    }
  }, [isSuperAdmin]);

  const refreshShops = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingShops(true);
    const list = await loadShops();
    if (list) {
      setShops(list);
      setSelectedShopIdState((prev) => {
        if (
          prev !== "all" &&
          !list.some((s: SuperAdminShopItem) => s.id === prev)
        ) {
          if (typeof window !== "undefined") {
            window.localStorage.setItem(STORAGE_KEY, "all");
          }
          return "all";
        }
        return prev;
      });
    }
    setLoadingShops(false);
  }, [isSuperAdmin, loadShops]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let cancelled = false;

    void (async () => {
      const list = await loadShops();
      if (cancelled) return;
      if (list) {
        setShops(list);
        const saved =
          typeof window !== "undefined"
            ? window.localStorage.getItem(STORAGE_KEY)?.trim()
            : null;
        if (saved && saved !== "all" && list.some((s) => s.id === saved)) {
          setSelectedShopIdState(saved);
        } else {
          setSelectedShopIdState("all");
          if (typeof window !== "undefined") {
            window.localStorage.setItem(STORAGE_KEY, "all");
          }
        }
      }
      setLoadingShops(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [isSuperAdmin, loadShops]);

  const selectedShop = useMemo(() => {
    if (!isSuperAdmin || selectedShopId === "all") return null;
    return shops.find((s) => s.id === selectedShopId) || null;
  }, [isSuperAdmin, selectedShopId, shops]);

  const value = useMemo(
    () => ({
      isSuperAdmin,
      shops,
      selectedShopId: isSuperAdmin ? selectedShopId : "all",
      setSelectedShopId,
      selectedShop,
      loadingShops,
      refreshShops,
    }),
    [
      isSuperAdmin,
      shops,
      selectedShopId,
      setSelectedShopId,
      selectedShop,
      loadingShops,
      refreshShops,
    ]
  );

  return (
    <SuperAdminShopContext.Provider value={value}>
      {children}
    </SuperAdminShopContext.Provider>
  );
}

export function useSuperAdminShop() {
  return useContext(SuperAdminShopContext);
}

export function SuperAdminShopSelector({
  className = "",
  label = "Shop:",
}: {
  className?: string;
  label?: string;
}) {
  const {
    isSuperAdmin,
    shops,
    selectedShopId,
    setSelectedShopId,
    loadingShops,
  } = useSuperAdminShop();

  if (!isSuperAdmin) return null;

  return (
    <div
      className={`inline-flex items-center gap-2 bg-indigo-50/70 border border-indigo-200/90 rounded-xl px-2.5 py-1.5 ${className}`}
    >
      <Store className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
      {label && (
        <span className="text-[11px] font-bold text-indigo-700 whitespace-nowrap hidden sm:inline">
          {label}
        </span>
      )}
      <select
        aria-label="Filter by Shop Name"
        value={selectedShopId}
        onChange={(e) => setSelectedShopId(e.target.value)}
        disabled={loadingShops && shops.length === 0}
        className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer pr-1 max-w-[200px] sm:max-w-[240px] truncate"
      >
        <option value="all">All Shops ({shops.length})</option>
        {shops.map((shop) => (
          <option key={shop.id} value={shop.id}>
            {shop.name}
            {shop.city ? ` — ${shop.city}` : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
