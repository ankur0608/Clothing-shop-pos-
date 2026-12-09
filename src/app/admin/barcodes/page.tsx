"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Barcode as BarcodeIcon,
  Printer,
  Search,
  RefreshCw,
  Copy,
  Check,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import BarcodeRenderer from "@/components/BarcodeRenderer";
import RefreshButton from "@/components/RefreshButton";
import { fetchWithAdminCache } from "@/lib/admin-cache";
import {
  SuperAdminShopSelector,
  useSuperAdminShop,
} from "@/components/SuperAdminShopContext";

interface VariantItem {
  id: string;
  productId: string;
  productName: string;
  category: string;
  sku: string;
  barcode: string;
  hasBarcode: boolean;
  size: string;
  color: string;
  price: number;
  stock: number;
}

interface Product {
  id: string;
  name: string;
  sku: string;
  barcode?: string | null;
  category: string;
  price: number;
  variants: {
    id: string;
    productId: string;
    sku: string;
    barcode?: string | null;
    size: string;
    color: string;
    price: number;
    stock: number;
  }[];
}

export default function BarcodeLabelsPage() {
  const { isSuperAdmin, selectedShopId } = useSuperAdminShop();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [variantFilter, setVariantFilter] = useState<"ready" | "in_stock" | "all">("ready");

  // Multi-select variants & copies per variant
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copiesById, setCopiesById] = useState<Record<string, number>>({});
  const [bulkCopiesInput, setBulkCopiesInput] = useState<string>("5");
  const [mobileTab, setMobileTab] = useState<"labels" | "settings">("labels");

  // Print settings
  const [labelSize, setLabelSize] = useState<"50x25" | "50x30" | "38x25" | "60x40" | "40x20">("50x25");
  const [paperType, setPaperType] = useState<"roll" | "a4">("roll");
  const [priceOnLabel, setPriceOnLabel] = useState<"mrp" | "selling" | "none">("mrp");

  // Print mode: "selected" or "all_ready"
  const [printMode, setPrintMode] = useState<"selected" | "all_ready">("selected");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchProducts = async (force = false) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (isSuperAdmin && selectedShopId) {
        params.set("shopId", selectedShopId);
      }
      const queryStr = params.toString();
      const cacheScope = isSuperAdmin ? `shop:${selectedShopId}` : "tenant";
      const list = await fetchWithAdminCache<Product[]>(
        `barcodes:products:${cacheScope}`,
        async () => {
          const res = await fetch(
            `/api/admin/products${queryStr ? `?${queryStr}` : ""}`
          );
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Failed to load products");
          return Array.isArray(data.products) ? data.products : [];
        },
        { force }
      );
      setProducts(list);
    } catch (err) {
      console.error("Failed to load products for barcodes:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [selectedShopId]);

  // Flatten all variants
  const allVariants = useMemo<VariantItem[]>(() => {
    const list: VariantItem[] = [];
    products.forEach((p) => {
      if (p.variants && p.variants.length > 0) {
        p.variants.forEach((v) => {
          const code = (v.barcode || v.sku || "").trim();
          list.push({
            id: v.id,
            productId: p.id,
            productName: p.name,
            category: p.category,
            sku: v.sku || `${p.sku}-${v.color.slice(0, 3)}-${v.size}`,
            barcode: code,
            hasBarcode: Boolean(code),
            size: v.size,
            color: v.color,
            price: Number(v.price || p.price || 0),
            stock: Number(v.stock || 0),
          });
        });
      } else {
        const code = (p.barcode || p.sku || "").trim();
        list.push({
          id: p.id,
          productId: p.id,
          productName: p.name,
          category: p.category,
          sku: p.sku,
          barcode: code,
          hasBarcode: Boolean(code),
          size: "Standard",
          color: "Standard",
          price: Number(p.price || 0),
          stock: 0,
        });
      }
    });
    return list;
  }, [products]);

  const readyVariants = useMemo(
    () => allVariants.filter((v) => v.hasBarcode),
    [allVariants]
  );

  const filteredVariants = useMemo(() => {
    const q = search.toLowerCase().trim();
    return allVariants.filter((v) => {
      if (variantFilter === "ready" && !v.hasBarcode) return false;
      if (variantFilter === "in_stock" && (!v.hasBarcode || v.stock <= 0)) return false;
      if (!q) return true;
      return (
        v.productName.toLowerCase().includes(q) ||
        v.sku.toLowerCase().includes(q) ||
        v.barcode.toLowerCase().includes(q) ||
        v.size.toLowerCase().includes(q) ||
        v.color.toLowerCase().includes(q)
      );
    });
  }, [allVariants, variantFilter, search]);

  const getCopies = (id: string) => Math.max(1, copiesById[id] ?? 1);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectVisible = () => {
    const visibleIds = filteredVariants.filter((v) => v.hasBarcode).map((v) => v.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const handleSelectAllReady = () => {
    setSelectedIds(readyVariants.map((v) => v.id));
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleSetOneEach = () => {
    const next: Record<string, number> = { ...copiesById };
    const targets = selectedIds.length > 0 ? selectedIds : filteredVariants.map((v) => v.id);
    targets.forEach((id) => {
      next[id] = 1;
    });
    setCopiesById(next);
  };

  const handleUseStockQty = () => {
    const next: Record<string, number> = { ...copiesById };
    const targets = selectedIds.length > 0 ? selectedIds : filteredVariants.map((v) => v.id);
    targets.forEach((id) => {
      const found = allVariants.find((v) => v.id === id);
      next[id] = Math.max(1, found?.stock || 1);
    });
    setCopiesById(next);
  };

  const handleApplyBulkCopies = () => {
    const count = Math.max(1, Math.min(200, parseInt(bulkCopiesInput, 10) || 1));
    const next: Record<string, number> = { ...copiesById };
    const targets = selectedIds.length > 0 ? selectedIds : filteredVariants.map((v) => v.id);
    targets.forEach((id) => {
      next[id] = count;
    });
    setCopiesById(next);
  };

  const selectedVariants = useMemo(
    () => readyVariants.filter((v) => selectedIds.includes(v.id)),
    [readyVariants, selectedIds]
  );

  const totalSelectedLabels = useMemo(
    () => selectedVariants.reduce((sum, v) => sum + getCopies(v.id), 0),
    [selectedVariants, copiesById]
  );

  const totalAllReadyLabels = useMemo(
    () => readyVariants.reduce((sum, v) => sum + getCopies(v.id), 0),
    [readyVariants, copiesById]
  );

  const previewVariant = selectedVariants[0] || null;

  const [labelWidthMm, labelHeightMm] = useMemo(() => {
    const [w, h] = labelSize.split("x").map(Number);
    return [w || 50, h || 25];
  }, [labelSize]);

  // Build flat list of barcodes to print
  const labelsToPrintList = useMemo(() => {
    const source = printMode === "all_ready" ? readyVariants : selectedVariants;
    const result: { key: string; barcode: string }[] = [];
    source.forEach((v) => {
      const count = Math.min(200, getCopies(v.id));
      for (let i = 0; i < count; i++) {
        result.push({ key: `${v.id}-${i}`, barcode: v.barcode });
      }
    });
    return result;
  }, [printMode, readyVariants, selectedVariants, copiesById]);

  const triggerPrint = (mode: "selected" | "all_ready") => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 60);
  };

  const handleCopyCode = (id: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="w-full max-w-6xl space-y-3 sm:space-y-5 font-sans pb-20 lg:pb-10">
      {/* Printable Sheet (ONLY barcode + code, no other text or names) */}
      <div
        id="printable-barcode-sheet"
        className="hidden print:block print:w-full bg-white text-black"
      >
        <style jsx global>{`
          @media print {
            body * {
              visibility: hidden !important;
            }
            #printable-barcode-sheet,
            #printable-barcode-sheet * {
              visibility: visible !important;
            }
            #printable-barcode-sheet {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              background: white !important;
              color: black !important;
              margin: 0 !important;
              padding: 0 !important;
            }
            .label-sheet-a4 {
              display: flex !important;
              flex-wrap: wrap !important;
              gap: 3mm !important;
              padding: 5mm !important;
            }
            .label-page {
              width: ${labelWidthMm}mm;
              height: ${labelHeightMm}mm;
              ${paperType === "roll" ? "page-break-after: always; break-after: page;" : "break-inside: avoid;"}
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              padding: 1.5mm;
              box-sizing: border-box;
              text-align: center;
            }
            .label-page:last-child {
              page-break-after: auto;
              break-after: auto;
            }
            @page {
              size: ${paperType === "a4" ? "A4" : `${labelWidthMm}mm ${labelHeightMm}mm`};
              margin: 0;
            }
          }
        `}</style>
        <div className={paperType === "a4" ? "label-sheet-a4" : ""}>
          {labelsToPrintList.map((item) => (
            <div key={item.key} className="label-page">
              <BarcodeRenderer
                value={item.barcode}
                height={labelHeightMm <= 25 ? 32 : 42}
                moduleWidth={labelWidthMm <= 40 ? 1.1 : 1.4}
                showText={true}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 print:hidden">
        <div>
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-[11px] font-bold text-indigo-700 uppercase tracking-wider mb-1">
            <BarcodeIcon className="w-3.5 h-3.5" />
            <span>Barcode Labels</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight">
            Barcode Labels
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Select variants, set copies, and print clean barcode &amp; code labels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SuperAdminShopSelector />
          <RefreshButton onClick={() => fetchProducts(true)} loading={loading} />
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </Link>
        </div>
      </div>

      {/* Mobile View Tab Switcher */}
      <div className="lg:hidden flex items-center bg-white p-1 rounded-2xl border border-slate-200 shadow-xs print:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("labels")}
          className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileTab === "labels"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <BarcodeIcon className="w-3.5 h-3.5" />
          <span>Choose Labels ({filteredVariants.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("settings")}
          className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileTab === "settings"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Print Settings ({totalSelectedLabels})</span>
        </button>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start print:hidden">
        {/* Left Column: Choose labels */}
        <div className={`lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-3.5 sm:p-6 shadow-xs space-y-3 sm:space-y-4 ${mobileTab === "labels" ? "block" : "hidden lg:block"}`}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">Choose labels</h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                Only active variants with a barcode are listed.
              </p>
            </div>
            {selectedVariants.length > 0 && (
              <span className="lg:hidden text-[11px] font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full border border-indigo-100 shrink-0">
                {selectedVariants.length} selected
              </span>
            )}
          </div>

          {/* Search + Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product, size, colour or barcode"
                className="w-full pl-9 pr-3 py-2 sm:py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
              />
            </div>

            <div className="sm:col-span-4">
              <select
                value={variantFilter}
                onChange={(e) => setVariantFilter(e.target.value as any)}
                className="w-full px-3 py-2 sm:py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
              >
                <option value="ready">All ready variants</option>
                <option value="in_stock">In stock only</option>
                <option value="all">All variants</option>
              </select>
            </div>
          </div>

          {/* Selection Action Buttons */}
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleSelectVisible}
              className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] sm:text-xs font-semibold transition cursor-pointer truncate"
            >
              Select visible
            </button>
            <button
              type="button"
              onClick={handleSelectAllReady}
              className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] sm:text-xs font-semibold transition cursor-pointer truncate"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={handleClearSelection}
              className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] sm:text-xs font-semibold transition cursor-pointer truncate"
            >
              Clear
            </button>
          </div>

          {/* Copies per variant */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5">
            <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
              <span className="sm:hidden">Copies:</span>
              <span className="hidden sm:inline">Copies per variant:</span>
            </span>
            <button
              type="button"
              onClick={handleSetOneEach}
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] sm:text-xs font-semibold transition cursor-pointer"
            >
              1 each
            </button>
            <button
              type="button"
              onClick={handleUseStockQty}
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-[11px] sm:text-xs font-semibold transition cursor-pointer"
            >
              Stock qty
            </button>
            <input
              type="number"
              min={1}
              max={200}
              value={bulkCopiesInput}
              onChange={(e) => setBulkCopiesInput(e.target.value)}
              className="w-12 sm:w-16 px-2 py-1 sm:py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-center font-semibold text-slate-900 focus:outline-none focus:border-indigo-600"
            />
            <button
              type="button"
              onClick={handleApplyBulkCopies}
              className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-[11px] sm:text-xs font-semibold transition cursor-pointer"
            >
              Apply
            </button>
          </div>

          {/* Variant List */}
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Loading variants...
            </div>
          ) : filteredVariants.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/40">
              <p className="text-sm font-bold text-slate-800">
                No printable labels found
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Generate barcodes or change the search filter.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-y-auto max-h-[46vh] sm:max-h-[540px] divide-y divide-slate-100">
              {filteredVariants.map((v) => {
                const isChecked = selectedIds.includes(v.id);
                const copies = getCopies(v.id);
                return (
                  <div
                    key={v.id}
                    className={`p-2.5 sm:p-3.5 flex items-center justify-between gap-2 sm:gap-3 transition ${
                      isChecked ? "bg-indigo-50/50" : "hover:bg-slate-50/70"
                    }`}
                  >
                    <label className="flex items-center gap-2.5 sm:gap-3 cursor-pointer min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!v.hasBarcode}
                        onChange={() => toggleSelect(v.id)}
                        className="w-4 h-4 rounded text-indigo-600 border-slate-300 focus:ring-indigo-500 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {v.productName}{" "}
                          <span className="font-medium text-slate-500">
                            · {v.color} / {v.size}
                          </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-0.5 text-[10px] sm:text-[11px] text-slate-500">
                          <span className="font-mono font-semibold text-indigo-700">
                            {v.barcode || "No barcode"}
                          </span>
                          <span>· {v.stock} pcs</span>
                        </div>
                      </div>
                    </label>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(v.id, v.barcode)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 cursor-pointer"
                        title="Copy barcode"
                      >
                        {copiedId === v.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <div className="flex items-center gap-1">
                        <span className="hidden sm:inline text-[11px] text-slate-500">Copies:</span>
                        <span className="sm:hidden text-[10px] font-semibold text-slate-400">×</span>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          aria-label="Copies"
                          value={copies}
                          onChange={(e) => {
                            const val = Math.max(1, Math.min(200, parseInt(e.target.value, 10) || 1));
                            setCopiesById((prev) => ({ ...prev, [v.id]: val }));
                          }}
                          className="w-12 sm:w-16 px-1.5 sm:px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs text-center font-semibold text-slate-900 focus:outline-none focus:border-indigo-600"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sticky Sidebar: Print settings */}
        <aside className={`lg:col-span-4 lg:sticky lg:top-20 self-start ${mobileTab === "settings" ? "block" : "hidden lg:block"}`}>
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Print settings
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Label size
                </label>
                <select
                  value={labelSize}
                  onChange={(e) => setLabelSize(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                >
                  <option value="50x25">50 × 25 mm</option>
                  <option value="50x30">50 × 30 mm</option>
                  <option value="38x25">38 × 25 mm</option>
                  <option value="60x40">60 × 40 mm</option>
                  <option value="40x20">40 × 20 mm</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Paper type
                </label>
                <select
                  value={paperType}
                  onChange={(e) => setPaperType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                >
                  <option value="roll">Single label / roll</option>
                  <option value="a4">A4 Sheet (Grid)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Price on label
                </label>
                <select
                  value={priceOnLabel}
                  onChange={(e) => setPriceOnLabel(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                >
                  <option value="mrp">MRP</option>
                  <option value="selling">Selling price</option>
                  <option value="none">Barcode &amp; code only</option>
                </select>
              </div>
            </div>

            {/* Label preview (Barcode & code only) */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                Label preview
              </label>
              <div className="min-h-[110px] rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col items-center justify-center p-4">
                {previewVariant ? (
                  <div className="bg-white border border-slate-300 rounded-lg px-4 py-2.5 shadow-2xs flex flex-col items-center justify-center">
                    <BarcodeRenderer
                      value={previewVariant.barcode}
                      height={labelHeightMm <= 25 ? 32 : 40}
                      moduleWidth={labelWidthMm <= 40 ? 1.1 : 1.35}
                      showText={true}
                    />
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">
                    No label to preview
                  </span>
                )}
              </div>
            </div>

            {/* Counts */}
            <div className="divide-y divide-slate-100 text-xs sm:text-sm">
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-500">Selected variants</span>
                <span className="font-bold text-slate-900">
                  {selectedVariants.length}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-slate-500">Labels to print</span>
                <span className="font-bold text-slate-900">
                  {totalSelectedLabels}
                </span>
              </div>
            </div>

            {/* Print Buttons */}
            <div className="space-y-2">
              <button
                type="button"
                disabled={selectedVariants.length === 0}
                onClick={() => triggerPrint("selected")}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print selected ({totalSelectedLabels})</span>
              </button>

              <button
                type="button"
                disabled={readyVariants.length === 0}
                onClick={() => triggerPrint("all_ready")}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                <span>Print all ready ({totalAllReadyLabels})</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Print at 100% / actual size. Disable headers and footers. Match the printer&apos;s paper size.
            </p>
          </div>
        </aside>
      </div>

      {/* Sticky Mobile Print Bar (always accessible above bottom nav) */}
      <div className="fixed bottom-[64px] left-0 right-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-3 py-2.5 flex items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setMobileTab(mobileTab === "labels" ? "settings" : "labels")}
          className="min-w-0 text-left flex flex-col cursor-pointer"
        >
          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            {selectedVariants.length} selected · {labelSize.replace("x", "×")} mm
          </span>
          <span className="text-sm font-black text-indigo-600 leading-tight">
            {totalSelectedLabels} {totalSelectedLabels === 1 ? "label" : "labels"} ready
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab(mobileTab === "labels" ? "settings" : "labels")}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition cursor-pointer"
          >
            {mobileTab === "labels" ? "Settings" : "Labels"}
          </button>

          {selectedVariants.length > 0 ? (
            <button
              type="button"
              onClick={() => triggerPrint("selected")}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-indigo-100 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print ({totalSelectedLabels})</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={readyVariants.length === 0}
              onClick={() => triggerPrint("all_ready")}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-extrabold text-xs rounded-xl shadow-md shadow-indigo-100 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print All ({totalAllReadyLabels})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
