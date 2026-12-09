"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Users,
  Search,
  Phone,
  User,
  Receipt,
  IndianRupee,
  ChevronDown,
  ChevronUp,
  Printer,
  Loader2,
  CheckCircle2,
  Sparkles,
  Clock,
  UserCheck,
  Store,
} from "lucide-react";
import PaymentBillModal, { BillOrderData } from "@/components/PaymentBillModal";
import RefreshButton from "@/components/RefreshButton";
import { fetchWithAdminCache } from "@/lib/admin-cache";
import {
  SuperAdminShopSelector,
  useSuperAdminShop,
} from "@/components/SuperAdminShopContext";

interface OrderItemData {
  id: string;
  productId?: string;
  productName: string;
  sku: string;
  barcode?: string | null;
  size?: string | null;
  color?: string | null;
  price: number;
  quantity: number;
  total: number;
}

interface OrderShopInfo {
  id: string;
  name: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  mobile?: string | null;
  gstin?: string | null;
}

interface OrderData {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  returnedAmount?: number;
  netAmount?: number;
  paymentMethod: string;
  paymentStatus: string;
  amountPaid: number;
  changeReturned: number;
  notes?: string | null;
  adminName?: string;
  adminEmail?: string;
  shopId?: string | null;
  shopName?: string | null;
  shop?: OrderShopInfo | null;
  itemsCount: number;
  items: OrderItemData[];
  returns?: any[];
}

interface CustomerProfile {
  id: string;
  name: string;
  phone: string;
  isWalkIn: boolean;
  shopNames?: string[];
  totalOrders: number;
  totalSpent: number;
  totalRefunded?: number;
  totalReturnsCount?: number;
  firstOrderDate: string;
  lastOrderDate: string;
  paymentBreakdown: {
    CASH: number;
    UPI: number;
    CARD: number;
    OTHER: number;
  };
  orders: OrderData[];
}

export default function AdminCustomersPage() {
  const { isSuperAdmin, selectedShopId } = useSuperAdminShop();

  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [allOrders, setAllOrders] = useState<OrderData[]>([]);
  const [stats, setStats] = useState({
    totalCustomers: 0,
    totalNamedCustomers: 0,
    totalOrders: 0,
    totalRevenue: 0,
    repeatCustomers: 0,
    avgOrderValue: 0,
  });

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<string>("");
  const [dateRange, setDateRange] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"customers" | "orders">(
    "customers"
  );
  const didReadUrlSearchRef = useRef(false);
  const searchRef = useRef("");
  searchRef.current = search;

  // Accordion state: Set of customer IDs that are currently expanded
  const [expandedCustomerIds, setExpandedCustomerIds] = useState<Set<string>>(
    new Set()
  );

  // Modal State for viewing receipt
  const [selectedBillOrder, setSelectedBillOrder] =
    useState<BillOrderData | null>(null);
  const [selectedBillShop, setSelectedBillShop] =
    useState<OrderShopInfo | null>(null);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);

  const loadCustomers = useCallback(
    async (opts?: {
      force?: boolean;
      searchOverride?: string;
      syncUrlSearch?: boolean;
    }) => {
      const effectiveSearch =
        opts?.searchOverride !== undefined
          ? opts.searchOverride
          : searchRef.current;
      const params = new URLSearchParams();
      if (effectiveSearch) params.set("search", effectiveSearch);
      if (paymentFilter) params.set("paymentMethod", paymentFilter);
      if (dateRange !== "all") params.set("dateRange", dateRange);
      if (isSuperAdmin && selectedShopId) {
        params.set("shopId", selectedShopId);
      }

      const queryStr = params.toString();
      const cacheScope = isSuperAdmin ? `shop:${selectedShopId}` : "tenant";
      const data = await fetchWithAdminCache<any>(
        `customers:${cacheScope}:${queryStr || "all"}`,
        async () => {
          const res = await fetch(`/api/admin/customers?${queryStr}`);
          const json = await res.json();
          if (!res.ok)
            throw new Error(json.error || "Failed to load customers");
          return json;
        },
        { force: opts?.force }
      );

      if (opts?.syncUrlSearch && effectiveSearch) {
        setSearch(effectiveSearch);
      }

      if (data.success) {
        setCustomers(data.customers || []);
        setAllOrders(data.allOrders || []);
        setStats(
          data.stats || {
            totalCustomers: 0,
            totalNamedCustomers: 0,
            totalOrders: 0,
            totalRevenue: 0,
            repeatCustomers: 0,
            avgOrderValue: 0,
          }
        );

        if (
          data.customers?.length > 0 &&
          (effectiveSearch || data.customers.length <= 3)
        ) {
          setExpandedCustomerIds(new Set([data.customers[0].id]));
        } else {
          setExpandedCustomerIds(new Set());
        }
      }
    },
    [paymentFilter, dateRange, isSuperAdmin, selectedShopId]
  );

  const fetchData = async (force = false, searchOverride?: string) => {
    try {
      setLoading(true);
      await loadCustomers({ force, searchOverride });
    } catch (err) {
      console.error("Failed to load customer & order records:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const isFirstRun = !didReadUrlSearchRef.current;
    didReadUrlSearchRef.current = true;

    const urlSearch =
      isFirstRun && typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("search") || ""
        : "";

    void (async () => {
      try {
        await loadCustomers(
          isFirstRun && urlSearch
            ? { searchOverride: urlSearch, syncUrlSearch: true }
            : undefined
        );
      } catch (err) {
        console.error("Failed to load customer & order records:", err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [paymentFilter, dateRange, selectedShopId, loadCustomers]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const toggleCustomerExpand = (customerId: string) => {
    setExpandedCustomerIds((prev) => {
      const next = new Set(prev);
      if (next.has(customerId)) {
        next.delete(customerId);
      } else {
        next.add(customerId);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedCustomerIds(new Set(customers.map((c) => c.id)));
  };

  const collapseAll = () => {
    setExpandedCustomerIds(new Set());
  };

  const handleOpenReceipt = (order: OrderData) => {
    const formatted: BillOrderData = {
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone || undefined,
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      couponCode: order.couponCode || undefined,
      taxRate: order.taxRate,
      taxAmount: order.taxAmount,
      totalAmount: order.totalAmount,
      paymentMethod: order.paymentMethod,
      amountPaid: order.amountPaid,
      changeReturned: order.changeReturned,
      createdAt: order.createdAt,
      items: order.items.map((it) => ({
        productName: it.productName,
        sku: it.sku,
        barcode: it.barcode || undefined,
        size: it.size || undefined,
        color: it.color || undefined,
        price: it.price,
        quantity: it.quantity,
        total: it.total,
      })),
    };

    setSelectedBillShop(order.shop || null);
    setSelectedBillOrder(formatted);
    setIsBillModalOpen(true);
  };

  const billShopAddress = selectedBillShop
    ? [
        selectedBillShop.address,
        selectedBillShop.city,
        selectedBillShop.state,
        selectedBillShop.pincode,
      ]
        .filter((p): p is string => Boolean(p && p.trim()))
        .join(", ")
    : undefined;

  return (
    <div className="w-full space-y-5 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Customer &amp; User Orders
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Registered customer orders with user name &amp; mobile number (walk-in orders excluded)
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SuperAdminShopSelector />
          <RefreshButton onClick={() => fetchData(true)} loading={loading} />
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Customers */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
              Total Customers
            </span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">
              {stats.totalCustomers}
            </span>
            <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
              Name &amp; Mobile verified
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Only customers with name &amp; mobile recorded
          </p>
        </div>

        {/* Total Orders Placed */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
              Customer Orders
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">
              {stats.totalOrders}
            </span>
            <span className="text-xs font-medium text-slate-500">
              bills issued
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Orders linked to customer name &amp; mobile
          </p>
        </div>

        {/* Total Customer Revenue */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
              Customer Sales Volume
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-indigo-600">
              ₹
              {stats.totalRevenue.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Net spend from recorded customers
          </p>
        </div>

        {/* Repeat Customers & AOV */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
              Repeat Customers
            </span>
            <div className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-violet-700">
              {stats.repeatCustomers}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              (Avg Order: ₹{Math.round(stats.avgOrderValue)})
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Customers with more than 1 visit
          </p>
        </div>
      </div>

      {/* Search, Filter Bar and Tab Switches */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by User Name, Phone Number, Invoice # (INV-...), or Product Name..."
              className="w-full pl-10 pr-20 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  fetchData(false, "");
                }}
                className="absolute right-16 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold px-1.5 cursor-pointer"
                title="Clear search"
              >
                ×
              </button>
            )}
            <button
              type="submit"
              className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
            >
              Search
            </button>
          </form>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Payment Method Filter */}
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-indigo-600"
            >
              <option value="">All Payments</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
            </select>

            {/* Date Range Filter */}
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:bg-white focus:outline-none focus:border-indigo-600"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="week">Past 7 Days</option>
              <option value="month">Past 30 Days</option>
            </select>
          </div>
        </div>

        {/* View Mode Tabs & Accordion Controls */}
        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("customers")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "customers"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Customer Profiles &amp; Histories ({customers.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("orders")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === "orders"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Customer Order Transactions ({allOrders.length})</span>
            </button>
          </div>

          {activeTab === "customers" && customers.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={expandAll}
                className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
              >
                Expand All
              </button>
              <span className="text-slate-300">•</span>
              <button
                onClick={collapseAll}
                className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
              >
                Collapse All
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-16 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-3" />
          <p className="text-xs font-semibold text-slate-600">
            Loading customer details and order records...
          </p>
        </div>
      ) : activeTab === "customers" ? (
        /* ================= TAB 1: GROUPED CUSTOMER PROFILES ================= */
        customers.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="font-bold text-slate-800 text-sm">
              No customers found
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
              {search
                ? `No customers match "${search}". Try searching another name or mobile number.`
                : "Only orders with both a customer name and mobile number appear here (walk-in orders are hidden)."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {customers.map((customer) => {
              const isExpanded = expandedCustomerIds.has(customer.id);
              const initials = (customer.name || "U")
                .split(" ")
                .filter(Boolean)
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();

              return (
                <div
                  key={customer.id}
                  className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden transition-all duration-200"
                >
                  {/* Customer Card Header */}
                  <div
                    onClick={() => toggleCustomerExpand(customer.id)}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer hover:bg-slate-50/80 transition select-none"
                  >
                    {/* User Info Block */}
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      {/* Avatar */}
                      <div className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center font-black text-sm border shadow-xs bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white border-indigo-400">
                        {initials || <User className="w-5 h-5" />}
                      </div>

                      {/* Name & Phone */}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-extrabold text-slate-900 text-base leading-tight truncate">
                            {customer.name}
                          </h2>
                          <span className="bg-emerald-50 text-emerald-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Recorded Customer
                          </span>
                          {customer.totalOrders > 1 && (
                            <span className="bg-amber-50 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-200">
                              Repeat Customer ({customer.totalOrders} visits)
                            </span>
                          )}
                          {(customer.totalReturnsCount || 0) > 0 && (
                            <span className="bg-rose-50 text-rose-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-200">
                              {customer.totalReturnsCount} Return
                              {customer.totalReturnsCount === 1 ? "" : "s"} (-₹
                              {(customer.totalRefunded || 0).toFixed(2)})
                            </span>
                          )}
                          {isSuperAdmin &&
                            customer.shopNames &&
                            customer.shopNames.length > 0 && (
                              <span className="bg-indigo-50 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-indigo-200 inline-flex items-center gap-1">
                                <Store className="w-3 h-3" />
                                {customer.shopNames.join(", ")}
                              </span>
                            )}
                        </div>

                        {/* Contact details */}
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                          <span className="inline-flex items-center gap-1 text-slate-800 font-semibold bg-slate-100 px-2.5 py-0.5 rounded-lg border border-slate-200 font-mono">
                            <Phone className="w-3 h-3 text-emerald-600" />
                            {customer.phone}
                          </span>

                          <span className="text-slate-300">•</span>
                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            Last order:{" "}
                            {new Date(customer.lastOrderDate).toLocaleDateString(
                              "en-IN",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Financial Summary & Expand Trigger */}
                    <div className="flex items-center justify-between lg:justify-end gap-5 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                      {/* Orders Count */}
                      <div className="text-left lg:text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                          Orders Placed
                        </span>
                        <span className="text-base font-extrabold text-slate-800">
                          {customer.totalOrders}{" "}
                          <span className="text-xs font-normal text-slate-400">
                            {customer.totalOrders === 1 ? "order" : "orders"}
                          </span>
                        </span>
                      </div>

                      {/* Lifetime Total Spend */}
                      <div className="text-left lg:text-right">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                          Lifetime Spend
                        </span>
                        <span className="text-lg font-black text-indigo-600">
                          ₹
                          {customer.totalSpent.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      {/* Chevron Button */}
                      <div className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Order History Area */}
                  {isExpanded && (
                    <div className="border-t border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-4 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Receipt className="w-4 h-4 text-indigo-600" />
                          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                            Order History &amp; Purchased Items (
                            {customer.orders.length})
                          </h3>
                        </div>
                        <span className="text-[11px] text-slate-400 font-medium">
                          Click &quot;Print Bill&quot; on any order to preview or print invoice
                        </span>
                      </div>

                      {/* Orders List */}
                      <div className="space-y-3">
                        {customer.orders.map((order) => (
                          <div
                            key={order.id}
                            className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs hover:border-slate-300 transition space-y-3"
                          >
                            {/* Order Header */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="font-mono font-bold text-indigo-600 text-sm">
                                  {order.orderNumber}
                                </span>
                                {isSuperAdmin && order.shopName && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                    <Store className="w-3 h-3" />
                                    {order.shopName}
                                  </span>
                                )}
                                <span className="text-xs text-slate-500">
                                  {new Date(order.createdAt).toLocaleDateString(
                                    "en-IN",
                                    {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    }
                                  )}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    order.paymentMethod === "CASH"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : order.paymentMethod === "UPI"
                                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                      : "bg-violet-50 text-violet-700 border border-violet-200"
                                  }`}
                                >
                                  {order.paymentMethod}
                                </span>
                                {order.couponCode && (
                                  <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-bold">
                                    Coupon: {order.couponCode} (-₹
                                    {order.discountAmount.toFixed(2)})
                                  </span>
                                )}
                                {(order.returnedAmount || 0) > 0 && (
                                  <span className="bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded text-[10px] font-bold">
                                    Returned (-₹
                                    {(order.returnedAmount || 0).toFixed(2)})
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <span className="text-[10px] text-slate-400 block uppercase font-bold">
                                    {(order.returnedAmount || 0) > 0
                                      ? "Net Total"
                                      : "Grand Total"}
                                  </span>
                                  <span className="text-base font-black text-slate-900">
                                    ₹
                                    {(
                                      order.netAmount ?? order.totalAmount
                                    ).toFixed(2)}
                                  </span>
                                  {(order.returnedAmount || 0) > 0 && (
                                    <span className="block text-[10px] text-slate-400 line-through">
                                      ₹{order.totalAmount.toFixed(2)}
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleOpenReceipt(order)}
                                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                                  title="View and print thermal or full receipt"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>Print Bill</span>
                                </button>
                              </div>
                            </div>

                            {/* Order Details / Financial Breakdown */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                              <div>
                                <span className="text-[10px] text-slate-400 block">
                                  Subtotal
                                </span>
                                <span className="font-bold text-slate-700">
                                  ₹{order.subtotal.toFixed(2)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-400 block">
                                  Discount
                                </span>
                                <span className="font-bold text-emerald-700">
                                  ₹{order.discountAmount.toFixed(2)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-400 block">
                                  Tax / GST ({order.taxRate}%)
                                </span>
                                <span className="font-bold text-slate-700">
                                  ₹{order.taxAmount.toFixed(2)}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] text-slate-400 block">
                                  Cashier / Staff
                                </span>
                                <span className="font-bold text-slate-700 truncate block">
                                  {order.adminName || "Admin"}
                                </span>
                              </div>
                            </div>

                            {/* Itemized Table */}
                            <div className="overflow-x-auto rounded-lg border border-slate-100">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] uppercase text-slate-500 font-bold border-b border-slate-100">
                                  <tr>
                                    <th className="px-3 py-2">
                                      Item Name &amp; SKU
                                    </th>
                                    <th className="px-3 py-2 text-center">
                                      Variant (Size/Color)
                                    </th>
                                    <th className="px-3 py-2 text-right">
                                      Unit Price
                                    </th>
                                    <th className="px-3 py-2 text-center">
                                      Qty
                                    </th>
                                    <th className="px-3 py-2 text-right">
                                      Line Total
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {order.items.map((it) => (
                                    <tr
                                      key={it.id}
                                      className="hover:bg-slate-50/50"
                                    >
                                      <td className="px-3 py-2">
                                        <div className="font-semibold text-slate-900">
                                          {it.productName}
                                        </div>
                                        <div className="text-[10px] font-mono text-slate-400">
                                          {it.sku}{" "}
                                          {it.barcode
                                            ? `• Barcode: ${it.barcode}`
                                            : ""}
                                        </div>
                                      </td>
                                      <td className="px-3 py-2 text-center">
                                        {it.size || it.color ? (
                                          <div className="inline-flex items-center gap-1 text-[10px]">
                                            {it.size && (
                                              <span className="bg-indigo-50 text-indigo-700 font-bold px-1.5 py-0.5 rounded border border-indigo-100">
                                                Size: {it.size}
                                              </span>
                                            )}
                                            {it.color && (
                                              <span className="bg-amber-50 text-amber-800 font-bold px-1.5 py-0.5 rounded border border-amber-100">
                                                {it.color}
                                              </span>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="text-slate-400 text-[10px]">
                                            Standard
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-3 py-2 text-right text-slate-600 font-medium">
                                        ₹{it.price.toFixed(2)}
                                      </td>
                                      <td className="px-3 py-2 text-center font-bold text-slate-800">
                                        {it.quantity}
                                      </td>
                                      <td className="px-3 py-2 text-right font-extrabold text-slate-900">
                                        ₹{it.total.toFixed(2)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {order.returns && order.returns.length > 0 && (
                              <div className="bg-rose-50/70 border border-rose-200/80 rounded-lg p-3 space-y-1.5">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-800 block">
                                  Returns &amp; Refunds ({order.returns.length})
                                </span>
                                <div className="space-y-1">
                                  {order.returns.map((ret: any) => (
                                    <div
                                      key={ret.id}
                                      className="flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900"
                                    >
                                      <span>
                                        <span className="font-mono font-bold">
                                          {ret.returnNumber}
                                        </span>{" "}
                                        • {ret.productName} ×{" "}
                                        {ret.quantity || 1}{" "}
                                        <span className="text-[10px] text-rose-700">
                                          ({ret.condition || "SELLABLE"} •{" "}
                                          {ret.refundMethod || "CASH"})
                                        </span>
                                      </span>
                                      <span className="font-bold">
                                        -₹
                                        {Number(ret.refundAmount || 0).toFixed(
                                          2
                                        )}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* ================= TAB 2: CUSTOMER ORDER TRANSACTIONS FEED ================= */
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          {allOrders.length === 0 ? (
            <div className="p-12 text-center">
              <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="font-bold text-slate-800 text-sm">
                No customer orders found
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Only orders with both customer name and mobile number are shown here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider font-bold">
                  <tr>
                    <th className="px-4 py-3.5">Invoice #</th>
                    {isSuperAdmin && <th className="px-4 py-3.5">Shop</th>}
                    <th className="px-4 py-3.5">Date &amp; Time</th>
                    <th className="px-4 py-3.5">Customer / User Info</th>
                    <th className="px-4 py-3.5">Items Purchased</th>
                    <th className="px-4 py-3.5">Payment</th>
                    <th className="px-4 py-3.5 text-right">Grand Total</th>
                    <th className="px-4 py-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allOrders.map((order) => (
                    <tr
                      key={order.id}
                      className="hover:bg-slate-50/80 transition"
                    >
                      <td className="px-4 py-3.5 font-mono font-bold text-indigo-600">
                        <span className="block">{order.orderNumber}</span>
                        {(order.returnedAmount || 0) > 0 && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold font-sans">
                            Returned (-₹
                            {(order.returnedAmount || 0).toFixed(2)})
                          </span>
                        )}
                      </td>
                      {isSuperAdmin && (
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-semibold">
                            <Store className="w-3 h-3 shrink-0" />
                            <span>{order.shopName || "—"}</span>
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-3.5 text-slate-600">
                        {new Date(order.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                        <span className="block text-[10px] text-slate-400">
                          {new Date(order.createdAt).toLocaleTimeString(
                            "en-IN",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-800">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-bold text-slate-900">
                            {order.customerName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-600 font-mono mt-0.5">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>{order.customerPhone}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        <span className="font-semibold block">
                          {order.itemsCount} piece
                          {order.itemsCount > 1 ? "s" : ""}
                        </span>
                        <span className="text-[10px] text-slate-400 truncate max-w-xs block">
                          {order.items
                            .map((i) => i.productName)
                            .slice(0, 2)
                            .join(", ")}
                          {order.items.length > 2 ? "..." : ""}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            order.paymentMethod === "CASH"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : order.paymentMethod === "UPI"
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                              : "bg-violet-50 text-violet-700 border border-violet-200"
                          }`}
                        >
                          {order.paymentMethod}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-slate-900 text-sm">
                        ₹{(order.netAmount ?? order.totalAmount).toFixed(2)}
                        {(order.returnedAmount || 0) > 0 && (
                          <span className="block text-[10px] font-normal text-slate-400 line-through">
                            ₹{order.totalAmount.toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenReceipt(order)}
                          className="px-2.5 py-1.5 bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 border border-slate-200 hover:border-indigo-200 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1 cursor-pointer shadow-xs"
                          title="View & Print Bill Receipt"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Bill</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Bill & Invoice Receipt Modal */}
      <PaymentBillModal
        isOpen={isBillModalOpen}
        onClose={() => setIsBillModalOpen(false)}
        order={selectedBillOrder}
        storeName={selectedBillShop?.name || undefined}
        storeAddress={billShopAddress}
        storePhone={selectedBillShop?.mobile || undefined}
        gstin={selectedBillShop?.gstin || undefined}
      />
    </div>
  );
}
