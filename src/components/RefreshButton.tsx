"use client";

import React from "react";
import { RefreshCw } from "lucide-react";

interface RefreshButtonProps {
  onClick: () => void;
  loading?: boolean;
  label?: string;
  className?: string;
}

export default function RefreshButton({
  onClick,
  loading = false,
  label = "Refresh",
  className = "",
}: RefreshButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      title="Refresh data from server"
      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold shadow-xs transition disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${className}`}
    >
      <RefreshCw
        className={`w-3.5 h-3.5 text-slate-500 ${loading ? "animate-spin text-indigo-600" : ""}`}
      />
      <span>{loading ? "Refreshing..." : label}</span>
    </button>
  );
}
