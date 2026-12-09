"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Receipt,
  Search,
  Printer,
  Calendar,
  IndianRupee,
  CreditCard,
  QrCode,
  User,
  ShoppingBag,
  Loader2,
  RefreshCw,
  Eye,
  Filter,
  ChevronLeft,
  ChevronRight,
  Users,
  Store,
} from "lucide-react";
import PaymentBillModal, { BillOrderData } from "@/components/PaymentBillModal";
import RefreshButton from "@/components/RefreshButton";
import { fetchWithAdminCache } from "@/lib/admin-cache";
import {
  SuperAdminShopSelector,
  useSuperAdminShop,
} from "@/components/SuperAdminShopContext";

export default function AdminOrdersPage() {
  const { isSuperAdmin, selectedShopId } = useSuperAdminShop();
  const [orders, setOrders] = useState<any[]>([]);
  const [summary, setSummary] = useState<{
    totalRevenue: number;
    totalRefunded: number;
    totalBills: number;
    cashSales: number;
    upiSales: number;
    cardSales: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalCount: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [selectedOrder, setSelectedOrder] = useState<BillOrderData | null>(null);
  const [selectedOrderShop, setSelectedOrderShop] = useState<any | null>(null);
  const [isBillModalOpen, setIsBillModalOpen] = useState(false);

  const fetchOrders = async (targetPage = page, force = false) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (paymentFilter) params.set("paymentMethod", paymentFilter);
      if (isSuperAdmin && selectedShopId) {
        params.set("shopId", selectedShopId);
      }
      params.set("page", String(targetPage));
      params.set("limit", "20");

      const queryStr = params.toString();
      const cacheScope = isSuperAdmin ? `shop:${selectedShopId}` : "tenant";
      const data = await fetchWithAdminCache<any>(
        `orders:${cacheScope}:${queryStr}`,
        async () => {
          const res = await fetch(`/api/admin/orders?${queryStr}`);
          const json = await res.json();
          if (!res.ok) throw new Error(json.error || "Failed to load orders");
          return json;
        },
        { force }
      );
      if (Array.isArray(data.orders)) {
        setOrders(data.orders);
        if (data.summary) {
          setSummary(data.summary);
        }
        if (data.pagination) {
          setPagination(data.pagination);
        }
      }
    } catch (e) {
      console.error("Failed to load orders:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchOrders(1);
  }, [paymentFilter, selectedShopId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchOrders(1);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    fetchOrders(newPage);
  };

  const handleViewBill = (order: any) => {
    const formatted: BillOrderData = {
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      subtotal: Number(order.subtotal),
      discountAmount: Number(order.discountAmount || 0),
      couponCode: order.couponCode,
      taxRate: Number(order.taxRate || 0),
      taxAmount: Number(order.taxAmount || 0),
      totalAmount: Number(order.totalAmount),
      paymentMethod: order.paymentMethod,
      amountPaid: Number(order.amountPaid || order.totalAmount),
      changeReturned: Number(order.changeReturned || 0),
      createdAt: order.createdAt,
      items: (order.items || []).map((it: any) => ({
        productName: it.productName,
        sku: it.sku,
        barcode: it.barcode,
        size: it.size,
        color: it.color,
        price: Number(it.price),
        quantity: Number(it.quantity),
        total: Number(it.total),
      })),
    };
    setSelectedOrderShop(order.shop || null);
    setSelectedOrder(formatted);
    setIsBillModalOpen(true);
  };

  // Stats calculation (net of returns across all matching records)
  const getNetAmount = (o: any) =>
    o.netAmount !== undefined
      ? Number(o.netAmount)
      : Math.max(0, Number(o.totalAmount || 0) - Number(o.returnedAmount || 0));

  const totalRefunded =
    summary?.totalRefunded ??
    orders.reduce((sum, o) => sum + Number(o.returnedAmount || 0), 0);
  const totalRevenue =
    summary?.totalRevenue ??
    orders.reduce((sum, o) => sum + getNetAmount(o), 0);
  const totalBills = summary?.totalBills ?? orders.length;
  const cashSales =
    summary?.cashSales ??
    orders
      .filter((o) => o.paymentMethod === "CASH")
      .reduce((sum, o) => sum + getNetAmount(o), 0);
  const upiSales =
    summary?.upiSales ??
    orders
      .filter((o) => o.paymentMethod === "UPI")
      .reduce((sum, o) => sum + getNetAmount(o), 0);

  const billShopAddress = selectedOrderShop
    ? [
        selectedOrderShop.address,
        selectedOrderShop.city,
        selectedOrderShop.state,
        selectedOrderShop.pincode,
      ]
        .filter((p): p is string => Boolean(p && p.trim()))
        .join(", ")
    : undefined;

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Receipt className="w-6 h-6 text-indigo-600" />
            Billing & Sales History
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            View generated store receipts, sales performance, and reprint invoices
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SuperAdminShopSelector />
          <Link
            href="/admin/customers"
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Customers & User Orders</span>
          </Link>

          <RefreshButton onClick={() => fetchOrders(page, true)} loading={loading} />
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-400 block tracking-wider">
            Total Revenue
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-black text-indigo-600">
              ₹{totalRevenue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {totalRefunded > 0
              ? `Net after ₹${totalRefunded.toFixed(2)} in returns`
              : "Across all completed bills"}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-400 block tracking-wider">
            Invoices Generated
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-black text-slate-900">{totalBills}</span>
            <span className="text-xs text-slate-500 font-medium">bills</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Total customer transactions</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-400 block tracking-wider">
            Cash Collections
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-black text-emerald-600">
              ₹{cashSales.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Physical cash drawer total</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <span className="text-[11px] font-bold uppercase text-slate-400 block tracking-wider">
            UPI & Online Payments
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span className="text-2xl font-black text-violet-600">
              ₹{upiSales.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Digital QR & Card receipts</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Invoice No. (INV-...), Customer Name, or Phone..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-indigo-600"
          />
        </form>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:bg-white focus:outline-none"
          >
            <option value="">All Payment Modes</option>
            <option value="CASH">Cash Only</option>
            <option value="UPI">UPI Only</option>
            <option value="CARD">Card Only</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-bold text-slate-700 text-sm">No sales records yet</h3>
            <p className="text-xs text-slate-400 mt-1">
              Sales made through the POS Billing Terminal will show here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-5 py-3.5 font-bold">Invoice No</th>
                  {isSuperAdmin && <th className="px-5 py-3.5 font-bold">Shop</th>}
                  <th className="px-5 py-3.5 font-bold">Date & Time</th>
                  <th className="px-5 py-3.5 font-bold">Customer</th>
                  <th className="px-5 py-3.5 font-bold">Items Sold</th>
                  <th className="px-5 py-3.5 font-bold">Payment</th>
                  <th className="px-5 py-3.5 font-bold text-right">Grand Total</th>
                  <th className="px-5 py-3.5 font-bold text-center">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-5 py-3.5 font-mono font-bold text-indigo-600">
                      <span className="block">{order.orderNumber}</span>
                      {Number(order.returnedAmount || 0) > 0 && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold font-sans">
                          Returned (-₹{Number(order.returnedAmount).toFixed(2)})
                        </span>
                      )}
                    </td>
                    {isSuperAdmin && (
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-semibold">
                          <Store className="w-3 h-3 shrink-0" />
                          <span>{order.shop?.name || "—"}</span>
                        </span>
                      </td>
                    )}
                    <td className="px-5 py-3.5 text-slate-600">
                      {new Date(order.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                      <span className="block text-[10px] text-slate-400">
                        {new Date(order.createdAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-800">
                      {order.customerPhone &&
                      order.customerName &&
                      !["walk-in customer", "walk-in", "walkin"].includes(
                        order.customerName.trim().toLowerCase()
                      ) ? (
                        <Link
                          href={`/admin/customers?search=${encodeURIComponent(
                            order.customerPhone
                          )}`}
                          className="font-semibold block hover:text-indigo-600 hover:underline transition"
                          title="View customer user profile & orders"
                        >
                          {order.customerName}
                        </Link>
                      ) : (
                        <span className="font-semibold block">
                          {order.customerName || "Walk-in Customer"}
                        </span>
                      )}
                      {order.customerPhone && (
                        <span className="text-[10px] text-slate-400 font-mono">
                          {order.customerPhone}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {order.items?.length || 0} product{(order.items?.length || 0) > 1 ? "s" : ""}
                    </td>
                    <td className="px-5 py-3.5">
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
                    <td className="px-5 py-3.5 text-right font-extrabold text-slate-900 text-sm">
                      ₹{getNetAmount(order).toFixed(2)}
                      {Number(order.returnedAmount || 0) > 0 && (
                        <span className="block text-[10px] font-normal text-slate-400 line-through">
                          ₹{Number(order.totalAmount).toFixed(2)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <button
                        onClick={() => handleViewBill(order)}
                        className="p-1.5 bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 border border-slate-200 hover:border-indigo-200 rounded-lg transition inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                        title="View & Print Bill"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              Showing{" "}
              <strong>
                {Math.min(
                  (pagination.page - 1) * pagination.limit + 1,
                  pagination.totalCount
                )}
              </strong>{" "}
              to{" "}
              <strong>
                {Math.min(
                  pagination.page * pagination.limit,
                  pagination.totalCount
                )}
              </strong>{" "}
              of <strong>{pagination.totalCount}</strong> invoices
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={!pagination.hasPrevPage}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              <span className="px-3 py-1 font-bold text-slate-800">
                Page {pagination.page} of {pagination.totalPages}
              </span>

              <button
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={!pagination.hasNextPage}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bill & Receipt View Modal */}
      <PaymentBillModal
        isOpen={isBillModalOpen}
        onClose={() => setIsBillModalOpen(false)}
        order={selectedOrder}
        storeName={selectedOrderShop?.name || undefined}
        storeAddress={billShopAddress}
        storePhone={selectedOrderShop?.mobile || undefined}
        gstin={selectedOrderShop?.gstin || undefined}
      />
    </div>
  );
}
