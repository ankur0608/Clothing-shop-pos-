"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Store,
  UserPlus,
  Users,
  Phone,
  Mail,
  MapPin,
  FileText,
  Edit3,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Lock,
  Power,
  ArrowLeft,
  Search,
  Check,
  Ban,
  Clock,
  BarChart3,
  Receipt,
} from "lucide-react";
import { getRoleDisplayName } from "@/lib/rbac";
import {
  SuperAdminShopSelector,
  useSuperAdminShop,
} from "@/components/SuperAdminShopContext";

interface ShopData {
  id: string;
  name: string;
  address: string;
  city: string | null;
  state: string | null;
  pincode: string | null;
  mobile: string;
  email: string | null;
  gstin: string | null;
  _count?: {
    orders: number;
    products: number;
    returns: number;
    admins: number;
  };
}

interface AdminMember {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  role: string;
  approvalStatus: string;
  approvedAt: string | null;
  rejectionReason: string | null;
  shopId: string | null;
  shop: {
    id: string;
    name: string;
    city: string | null;
    state: string | null;
    mobile: string;
    gstin: string | null;
  } | null;
  isOnline: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  lastLogoutAt: string | null;
  createdAt: string;
}

export default function TeamAndShopPage() {
  const { selectedShopId, setSelectedShopId, refreshShops } = useSuperAdminShop();
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [allShops, setAllShops] = useState<ShopData[]>([]);
  const [shop, setShop] = useState<ShopData | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("ALL");

  // Add Admin Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newMobile, setNewMobile] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"SUB_ADMIN" | "ADMIN">("SUB_ADMIN");
  const [newShopId, setNewShopId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Edit Admin Modal
  const [editingAdmin, setEditingAdmin] = useState<AdminMember | null>(null);
  const [editName, setEditName] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editRole, setEditRole] = useState<"SUB_ADMIN" | "ADMIN">("SUB_ADMIN");
  const [editPassword, setEditPassword] = useState("");

  // Edit Shop Modal
  const [showShopModal, setShowShopModal] = useState(false);
  const [shopName, setShopName] = useState("");
  const [shopAddress, setShopAddress] = useState("");
  const [shopCity, setShopCity] = useState("");
  const [shopState, setShopState] = useState("");
  const [shopPincode, setShopPincode] = useState("");
  const [shopMobile, setShopMobile] = useState("");
  const [shopEmail, setShopEmail] = useState("");
  const [shopGstin, setShopGstin] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (selectedShopId) {
        params.set("shopId", selectedShopId);
      }
      const res = await fetch(`/api/admin/admins?${params.toString()}`);
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load team data");
      setAdmins(data.admins || []);
      setAllShops(data.shops || []);
      setShop(data.shop || null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [selectedShopId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (selectedShopId && selectedShopId !== "all") {
      setNewShopId(selectedShopId);
    } else if (allShops.length > 0) {
      setNewShopId((prev) => prev || allShops[0].id);
    }
  }, [selectedShopId, allShops]);

  const handleAddSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          mobile: newMobile,
          password: newPassword,
          role: newRole,
          ...(newShopId ? { shopId: newShopId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create admin account");

      setShowAddModal(false);
      setNewName("");
      setNewEmail("");
      setNewMobile("");
      setNewPassword("");
      setNewRole("SUB_ADMIN");
      showToast(`${getRoleDisplayName(newRole)} created successfully!`);
      fetchData();
      refreshShops();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create Sub-Admin");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (member: AdminMember) => {
    try {
      const res = await fetch(`/api/admin/admins/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !member.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      showToast(`${member.name} is now ${!member.isActive ? "Active" : "Disabled"}`);
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    }
  };

  const handleApprovalChange = async (
    member: AdminMember,
    approvalStatus: "APPROVED" | "REJECTED"
  ) => {
    let rejectionReason: string | undefined;
    if (approvalStatus === "REJECTED") {
      const reason = window.prompt(
        `Optional rejection reason for "${member.name}" (${member.shop?.name || member.email}):`,
        member.rejectionReason || ""
      );
      if (reason === null) return;
      rejectionReason = reason.trim() || undefined;
    }

    try {
      const res = await fetch(`/api/admin/admins/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalStatus, rejectionReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update approval status");
      showToast(
        `${member.name} has been ${approvalStatus === "APPROVED" ? "Approved" : "Rejected"}.`
      );
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update approval status");
    }
  };

  const openEditAdmin = (member: AdminMember) => {
    setEditingAdmin(member);
    setEditName(member.name);
    setEditMobile(member.mobile || "");
    setEditRole(member.role === "ADMIN" ? "ADMIN" : "SUB_ADMIN");
    setEditPassword("");
  };

  const handleSaveAdminEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/admins/${editingAdmin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          mobile: editMobile,
          role: editRole,
          ...(editPassword ? { password: editPassword } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update Sub-Admin");
      setEditingAdmin(null);
      showToast("Admin details updated!");
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update Sub-Admin");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubAdmin = async (member: AdminMember) => {
    if (!confirm(`Remove Sub-Admin "${member.name}" (${member.email})? This cannot be undone.`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/admins/${member.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove Sub-Admin");
      showToast("Sub-Admin removed.");
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove Sub-Admin");
    }
  };

  const openShopModal = () => {
    setShopName(shop?.name || "");
    setShopAddress(shop?.address || "");
    setShopCity(shop?.city || "");
    setShopState(shop?.state || "");
    setShopPincode(shop?.pincode || "");
    setShopMobile(shop?.mobile || "");
    setShopEmail(shop?.email || "");
    setShopGstin(shop?.gstin || "");
    setShowShopModal(true);
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/shop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(selectedShopId !== "all" ? { shopId: selectedShopId } : {}),
          name: shopName,
          address: shopAddress,
          city: shopCity,
          state: shopState,
          pincode: shopPincode,
          mobile: shopMobile,
          email: shopEmail,
          gstin: shopGstin,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save shop details");
      setShop(data.shop);
      setShowShopModal(false);
      showToast("Shop profile updated!");
      fetchData();
      refreshShops();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save shop details");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="max-w-lg mx-auto mt-12 bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Super Admin Access Only</h2>
        <p className="text-sm text-slate-500 mt-1.5">
          Only a Super Admin can manage Sub-Admins and Shop registration settings.
        </p>
        <Link
          href="/admin/dashboard"
          className="inline-flex items-center gap-2 mt-5 px-4 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-indigo-600" />
            Team & Shop Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage your Shop profile and view, approve, or control all Admin &amp; Sub-Admin accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SuperAdminShopSelector />
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm transition cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Admin</span>
          </button>
        </div>
      </div>

      {/* Alerts */}
      {toast && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* All Registered Shops Overview (when All Shops selected) OR Selected Shop Profile */}
      {selectedShopId === "all" && allShops.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  All Registered Shops ({allShops.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Click any shop or choose it from the Shop dropdown to view its sales, customers, inventory &amp; data.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/admin/dashboard"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>All Shops Dashboard</span>
              </Link>
              <Link
                href="/admin/orders"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>All Sales</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {allShops.map((s) => (
              <div
                key={s.id}
                className="border border-slate-200 rounded-xl p-4 hover:border-indigo-300 hover:bg-indigo-50/20 transition flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{s.name}</h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 shrink-0">
                      {s._count?.orders ?? 0} bills
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {[s.city, s.state].filter(Boolean).join(", ") || s.address}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                    Ph: {s.mobile} {s.gstin ? `• GSTIN: ${s.gstin}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-[11px]">
                  <span className="text-slate-500 font-medium">
                    {s._count?.products ?? 0} products • {s._count?.admins ?? 0} staff
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedShopId(s.id)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition cursor-pointer"
                    >
                      Select Shop
                    </button>
                    <Link
                      href="/admin/orders"
                      onClick={() => setSelectedShopId(s.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                    >
                      Sales
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Shop Profile Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-2xs">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {shop?.name || "Shop Profile Not Configured"}
              </h2>
              <p className="text-xs text-slate-500">
                {selectedShopId !== "all"
                  ? "Selected Shop Details"
                  : "Primary Store Details"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedShopId !== "all" && (
              <>
                <Link
                  href="/admin/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-700 transition"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Shop Dashboard</span>
                </Link>
                <Link
                  href="/admin/orders"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Shop Sales</span>
                </Link>
              </>
            )}
            <button
              onClick={openShopModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{shop ? "Edit Shop" : "Setup Shop"}</span>
            </button>
          </div>
        </div>

        {shop ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs sm:text-sm">
            <div className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Mobile</p>
                <p className="font-medium text-slate-800">{shop.mobile}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Email</p>
                <p className="font-medium text-slate-800">{shop.email || "—"}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <FileText className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase">GSTIN</p>
                <p className="font-medium text-slate-800">{shop.gstin || "Not Provided"}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold text-slate-400 uppercase">Address</p>
                <p className="font-medium text-slate-800">
                  {shop.address}
                  {[shop.city, shop.state, shop.pincode].filter(Boolean).length > 0 &&
                    `, ${[shop.city, shop.state, shop.pincode].filter(Boolean).join(", ")}`}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            Click &quot;Setup Shop&quot; to add your shop name, address, mobile number, and GSTIN.
          </p>
        )}
      </div>

      {/* Admins List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              All Admin Accounts ({admins.length})
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 text-xs font-semibold">
              {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map((status) => {
                const count =
                  status === "ALL"
                    ? admins.length
                    : admins.filter((a) => a.approvalStatus === status).length;
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      active
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {status === "ALL"
                      ? "All"
                      : status.charAt(0) + status.slice(1).toLowerCase()}{" "}
                    ({count})
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search admin or shop..."
                className="pl-8 pr-3 py-1.5 w-full sm:w-56 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Admin</th>
                <th className="py-3 px-4">Shop</th>
                <th className="py-3 px-4">Mobile</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Approval</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Login</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {admins
                .filter((member) => {
                  if (statusFilter !== "ALL" && member.approvalStatus !== statusFilter) {
                    return false;
                  }
                  const q = searchQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    member.name.toLowerCase().includes(q) ||
                    member.email.toLowerCase().includes(q) ||
                    (member.mobile || "").toLowerCase().includes(q) ||
                    (member.shop?.name || "").toLowerCase().includes(q)
                  );
                })
                .map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/60 transition">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{member.name}</p>
                        <p className="text-xs text-slate-500">{member.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    {member.shop ? (
                      <div>
                        <p className="font-medium text-slate-800 text-xs">{member.shop.name}</p>
                        {(member.shop.city || member.shop.state) && (
                          <p className="text-[11px] text-slate-400">
                            {[member.shop.city, member.shop.state].filter(Boolean).join(", ")}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 font-medium">
                    {member.mobile || "—"}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        member.role === "SUPER_ADMIN"
                          ? "bg-indigo-100 text-indigo-700"
                          : member.role === "ADMIN"
                          ? "bg-violet-100 text-violet-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {getRoleDisplayName(member.role)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col gap-0.5">
                      <span
                        className={`inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          member.approvalStatus === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : member.approvalStatus === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {member.approvalStatus === "PENDING" && <Clock className="w-3 h-3" />}
                        {member.approvalStatus === "APPROVED" && <CheckCircle2 className="w-3 h-3" />}
                        {member.approvalStatus === "REJECTED" && <Ban className="w-3 h-3" />}
                        {member.approvalStatus === "APPROVED"
                          ? "Approved"
                          : member.approvalStatus === "REJECTED"
                          ? "Rejected"
                          : "Pending"}
                      </span>
                      {member.approvalStatus === "REJECTED" && member.rejectionReason && (
                        <span className="text-[10px] text-rose-600 max-w-40 truncate" title={member.rejectionReason}>
                          {member.rejectionReason}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          member.isActive
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            member.isActive ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        />
                        {member.isActive ? "Active" : "Disabled"}
                      </span>
                      {member.isOnline && (
                        <span className="text-[10px] font-semibold text-emerald-600">
                          • Online
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-500">
                    {member.lastLoginAt
                      ? new Date(member.lastLoginAt).toLocaleString()
                      : "Never"}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {member.role !== "SUPER_ADMIN" ? (
                      <div className="inline-flex items-center gap-1">
                        {member.approvalStatus !== "APPROVED" && (
                          <button
                            onClick={() => handleApprovalChange(member, "APPROVED")}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition cursor-pointer"
                            title="Approve Admin"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {member.approvalStatus !== "REJECTED" && (
                          <button
                            onClick={() => handleApprovalChange(member, "REJECTED")}
                            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition cursor-pointer"
                            title="Reject Admin"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openEditAdmin(member)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                          title="Edit Admin"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(member)}
                          className={`p-1.5 rounded-lg transition cursor-pointer ${
                            member.isActive
                              ? "text-amber-600 hover:bg-amber-50"
                              : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                          title={member.isActive ? "Disable Account" : "Enable Account"}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteSubAdmin(member)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition cursor-pointer"
                          title="Delete Admin"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">Owner</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Sub-Admin Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                Register New Admin
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubAdmin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Amit Verma"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="amit@myshop.com"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={newMobile}
                  onChange={(e) => setNewMobile(e.target.value)}
                  placeholder="9876543210"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role *
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as "SUB_ADMIN" | "ADMIN")}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-indigo-600"
                >
                  <option value="SUB_ADMIN">Sub-Admin (POS &amp; Billing)</option>
                  <option value="ADMIN">Shop Admin (Full Shop Access)</option>
                </select>
              </div>
              {allShops.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Assign Shop *
                  </label>
                  <select
                    value={newShopId}
                    onChange={(e) => setNewShopId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-indigo-600"
                  >
                    {allShops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.city ? ` — ${s.city}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Login Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full pl-9 pr-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Sub-Admin Modal */}
      {editingAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                Edit Admin: {editingAdmin.name}
              </h3>
              <button
                onClick={() => setEditingAdmin(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdminEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={editMobile}
                  onChange={(e) => setEditMobile(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as "SUB_ADMIN" | "ADMIN")}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white focus:outline-none focus:border-indigo-600"
                >
                  <option value="SUB_ADMIN">Sub-Admin (POS &amp; Billing)</option>
                  <option value="ADMIN">Shop Admin (Full Shop Access)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password <span className="text-slate-400 font-normal">(Leave blank to keep current)</span>
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAdmin(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Shop Modal */}
      {showShopModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Store className="w-4 h-4 text-indigo-600" />
                Shop Profile Settings
              </h3>
              <button
                onClick={() => setShowShopModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveShop} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Shop Name *
                </label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={shopMobile}
                    onChange={(e) => setShopMobile(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Shop Email
                  </label>
                  <input
                    type="email"
                    value={shopEmail}
                    onChange={(e) => setShopEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GSTIN
                </label>
                <input
                  type="text"
                  value={shopGstin}
                  onChange={(e) => setShopGstin(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm uppercase focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Address *
                </label>
                <textarea
                  required
                  rows={2}
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600 resize-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={shopCity}
                    onChange={(e) => setShopCity(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    State
                  </label>
                  <input
                    type="text"
                    value={shopState}
                    onChange={(e) => setShopState(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    value={shopPincode}
                    onChange={(e) => setShopPincode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShopModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Shop Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
