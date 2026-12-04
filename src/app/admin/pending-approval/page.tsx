"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Store,
  User,
  Mail,
  Phone,
  MapPin,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { getDefaultRouteForAdmin } from "@/lib/rbac";

interface PendingAdminInfo {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  role: string;
  approvalStatus: string;
  rejectionReason: string | null;
  createdAt: string;
  shop: {
    id: string;
    name: string;
    address: string;
    city: string | null;
    state: string | null;
    pincode: string | null;
    mobile: string;
    gstin: string | null;
  } | null;
}

export default function PendingApprovalPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<PendingAdminInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const fetchStatus = useCallback(
    async (isManual = false) => {
      if (isManual) setChecking(true);
      else setLoading(true);
      try {
        const res = await fetch("/api/admin/profile");
        const data = await res.json();
        if (res.ok && data.admin) {
          setAdmin(data.admin);
          if (
            data.admin.role === "SUPER_ADMIN" ||
            data.admin.approvalStatus === "APPROVED"
          ) {
            router.replace(getDefaultRouteForAdmin(data.admin));
            router.refresh();
          }
        }
      } catch (err) {
        console.error("Failed to check approval status:", err);
      } finally {
        setLoading(false);
        setChecking(false);
      }
    },
    [router]
  );

  useEffect(() => {
    fetchStatus(false);
  }, [fetchStatus]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
        <p className="text-sm font-medium text-slate-600">
          Checking your shop approval status...
        </p>
      </div>
    );
  }

  const isRejected = admin?.approvalStatus === "REJECTED";

  return (
    <div className="max-w-3xl mx-auto py-4 sm:py-8">
      <div
        className={`rounded-2xl border p-6 sm:p-8 shadow-sm ${
          isRejected
            ? "bg-rose-50/70 border-rose-200"
            : "bg-amber-50/70 border-amber-200"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isRejected
                ? "bg-rose-100 text-rose-600"
                : "bg-amber-100 text-amber-600"
            }`}
          >
            {isRejected ? (
              <ShieldAlert className="w-6 h-6" />
            ) : (
              <Clock className="w-6 h-6" />
            )}
          </div>

          <div className="flex-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2 bg-white border border-slate-200 text-slate-700">
              {isRejected ? "Approval Rejected" : "Pending Super Admin Approval"}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              {isRejected
                ? "Your Shop Registration Was Rejected"
                : "Your Shop Is Waiting For Super Admin Approval"}
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {isRejected
                ? "Your shop account cannot access POS billing, inventory, orders, or other shop pages at this time."
                : "Thank you for registering your shop! All shop-related pages (Dashboard, POS Billing, Products, Orders, Customers, Returns, Barcodes, and Coupons) are locked until the Super Admin approves your account."}
            </p>

            {isRejected && admin?.rejectionReason && (
              <div className="mt-4 p-3.5 rounded-xl bg-white border border-rose-200 text-sm text-rose-800">
                <span className="font-semibold">Reason: </span>
                {admin.rejectionReason}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                onClick={() => fetchStatus(true)}
                disabled={checking}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                {checking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>{checking ? "Checking..." : "Check Approval Status"}</span>
              </button>

              <Link
                href="/admin/profile"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold transition"
              >
                <User className="w-4 h-4" />
                <span>View My Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Registration Summary */}
      {admin && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
            <div className="flex items-center gap-2 text-slate-900 font-bold text-sm mb-3">
              <User className="w-4 h-4 text-indigo-600" />
              <span>Admin Account</span>
            </div>
            <div className="space-y-2 text-xs sm:text-sm text-slate-600">
              <p>
                <span className="font-semibold text-slate-800">Name:</span>{" "}
                {admin.name}
              </p>
              <p className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>{admin.email}</span>
              </p>
              {admin.mobile && (
                <p className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{admin.mobile}</span>
                </p>
              )}
              <p className="flex items-center gap-1.5 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  Status:{" "}
                  <strong className="text-slate-900">
                    {admin.approvalStatus}
                  </strong>
                </span>
              </p>
            </div>
          </div>

          {admin.shop && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm mb-3">
                <Store className="w-4 h-4 text-indigo-600" />
                <span>Registered Shop</span>
              </div>
              <div className="space-y-2 text-xs sm:text-sm text-slate-600">
                <p className="font-semibold text-slate-900">{admin.shop.name}</p>
                <p className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <span>
                    {admin.shop.address}
                    {admin.shop.city ? `, ${admin.shop.city}` : ""}
                    {admin.shop.state ? `, ${admin.shop.state}` : ""}
                    {admin.shop.pincode ? ` - ${admin.shop.pincode}` : ""}
                  </span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{admin.shop.mobile}</span>
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
