"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Barcode,
  ChevronDown,
  ChevronRight,
  Info,
  Lightbulb,
  Loader2,
  Plus,
  Sparkles,
  X,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { generateRetailBarcode, generateSmartSku } from "@/lib/barcode";
import { invalidateAdminCache } from "@/lib/admin-cache";
import { useSuperAdminShop } from "@/components/SuperAdminShopContext";

const PRESET_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36"];

const PRESET_COLORS = [
  "Black",
  "White",
  "Navy",
  "Grey",
  "Red",
  "Blue",
  "Olive",
  "Beige",
  "Brown",
  "Pink",
  "Maroon",
];

const CATEGORIES = [
  "Shirts",
  "T-Shirts",
  "Jeans",
  "Trousers",
  "Kurtas",
  "Sarees",
  "Dresses",
  "Jackets",
  "Kids Wear",
  "Accessories",
  "Men",
  "Women",
  "Kids",
];

const DEPARTMENTS = ["Men", "Women", "Kids", "Unisex", "Accessories"];

const GST_RATES = [
  { label: "Choose applicable GST", value: "" },
  { label: "0% (Exempt)", value: "0" },
  { label: "5% (Apparel up to ₹1,000)", value: "5" },
  { label: "12% (Apparel above ₹1,000)", value: "12" },
  { label: "18% (Accessories / Other)", value: "18" },
];

const COLOR_HEX_MAP: Record<string, string> = {
  black: "#0f172a",
  white: "#f8fafc",
  navy: "#1e3a8a",
  "navy blue": "#1e3a8a",
  grey: "#64748b",
  gray: "#64748b",
  red: "#dc2626",
  blue: "#2563eb",
  olive: "#4d7c0f",
  beige: "#f5f5dc",
  brown: "#78350f",
  pink: "#ec4899",
  maroon: "#881337",
  green: "#16a34a",
  yellow: "#eab308",
};

interface VariantRow {
  key: string;
  size: string;
  color: string;
  pieces: string;
  barcode: string;
}

function AddOrEditProductContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isSuperAdmin, shops, selectedShopId } = useSuperAdminShop();
  const editId = searchParams.get("edit");
  const isEditMode = Boolean(editId);

  const [targetShopId, setTargetShopId] = useState("");

  useEffect(() => {
    if (!isSuperAdmin) return;
    if (selectedShopId && selectedShopId !== "all") {
      setTargetShopId(selectedShopId);
    } else if (shops.length > 0) {
      setTargetShopId((prev) => prev || shops[0].id);
    }
  }, [isSuperAdmin, selectedShopId, shops]);

  const [loadingProduct, setLoadingProduct] = useState(Boolean(editId));

  // 1. Basic information
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("");
  const [department, setDepartment] = useState("Men");
  const [brand, setBrand] = useState("");
  const [supplier, setSupplier] = useState("");

  // 2. Pricing & tax
  const [costPrice, setCostPrice] = useState("0");
  const [sellingPrice, setSellingPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [gstRate, setGstRate] = useState("");
  const [hsnCode, setHsnCode] = useState("");
  const [lowStockAlert, setLowStockAlert] = useState("3");

  // 3. Sizes, colours & opening stock (start clean — populated as user selects/adds)
  const [availableSizes, setAvailableSizes] = useState<string[]>(PRESET_SIZES);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [customSizeInput, setCustomSizeInput] = useState("");

  const [availableColors, setAvailableColors] = useState<string[]>(PRESET_COLORS);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [customColorInput, setCustomColorInput] = useState("");

  // Map of `${color}__${size}` -> { pieces, barcode }
  const [variantInputs, setVariantInputs] = useState<
    Record<string, { pieces: string; barcode: string }>
  >({});

  // 4. Optional garment details & location
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [fabric, setFabric] = useState("");
  const [fit, setFit] = useState("");
  const [season, setSeason] = useState("");
  const [rackLocation, setRackLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  // Submission state
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const formatFriendlyError = (msg?: string | null) => {
    if (!msg) return "Something went wrong while saving. Please try again.";
    const lower = msg.toLowerCase();
    if (
      lower.includes("prisma.") ||
      lower.includes("invocation") ||
      lower.includes("unknown argument") ||
      lower.includes("invalid `") ||
      msg.length > 220
    ) {
      return "Unable to save product right now. Please try again.";
    }
    return msg;
  };

  // Auto-dismiss popup messages after 4.5 seconds
  useEffect(() => {
    if (!errorMsg && !successMsg) return;
    const timer = setTimeout(() => {
      setErrorMsg(null);
      setErrorDetails([]);
      setSuccessMsg(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [errorMsg, successMsg]);

  // Load existing product when in Edit mode (?edit=<id>)
  useEffect(() => {
    if (!editId) {
      setLoadingProduct(false);
      return;
    }

    let cancelled = false;
    const loadProduct = async () => {
      try {
        setLoadingProduct(true);
        setErrorMsg(null);
        const res = await fetch(`/api/admin/products/${editId}`);
        const data = await res.json();
        if (!res.ok || !data.product) {
          throw new Error(data.error || "Failed to load product details");
        }
        if (cancelled) return;

        const p = data.product;
        setName(p.name || "");
        setSku(p.sku || "");
        setCategory(p.category || "");
        setCostPrice(String(p.costPrice ?? "0"));
        setSellingPrice(String(p.price ?? ""));
        setStatus(p.isActive === false ? "INACTIVE" : "ACTIVE");

        const pVariants: any[] = Array.isArray(p.variants) ? p.variants : [];
        if (pVariants.length > 0) {
          const sizes = Array.from(
            new Set(pVariants.map((v) => String(v.size || "").trim()).filter(Boolean))
          );
          const colors = Array.from(
            new Set(pVariants.map((v) => String(v.color || "").trim()).filter(Boolean))
          );

          setAvailableSizes((prev) => Array.from(new Set([...prev, ...sizes])));
          setAvailableColors((prev) => Array.from(new Set([...prev, ...colors])));
          setSelectedSizes(sizes);
          setSelectedColors(colors);

          const inputs: Record<string, { pieces: string; barcode: string }> = {};
          for (const v of pVariants) {
            const c = String(v.color || "").trim();
            const s = String(v.size || "").trim();
            if (c && s) {
              inputs[`${c}__${s}`] = {
                pieces: String(v.stock ?? 0),
                barcode: v.barcode ? String(v.barcode) : "",
              };
            }
          }
          setVariantInputs(inputs);
        } else {
          const sizes = p.size
            ? String(p.size)
                .split(",")
                .map((s: string) => s.trim())
                .filter(Boolean)
            : [];
          const colors = p.color
            ? String(p.color)
                .split(",")
                .map((c: string) => c.trim())
                .filter(Boolean)
            : [];
          setAvailableSizes((prev) => Array.from(new Set([...prev, ...sizes])));
          setAvailableColors((prev) => Array.from(new Set([...prev, ...colors])));
          setSelectedSizes(sizes);
          setSelectedColors(colors);
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(err?.message || "Failed to load product for editing.");
        }
      } finally {
        if (!cancelled) {
          setLoadingProduct(false);
        }
      }
    };

    loadProduct();
    return () => {
      cancelled = true;
    };
  }, [editId]);

  // Build ordered variant combinations (colour-grouped like the flow)
  const variantRows: VariantRow[] = useMemo(() => {
    const rows: VariantRow[] = [];
    for (const color of selectedColors) {
      for (const size of selectedSizes) {
        const key = `${color}__${size}`;
        const existing = variantInputs[key];
        rows.push({
          key,
          size,
          color,
          pieces: existing?.pieces ?? "0",
          barcode: existing?.barcode ?? "",
        });
      }
    }
    return rows;
  }, [selectedColors, selectedSizes, variantInputs]);

  // Keep variantInputs clean when sizes/colors change
  useEffect(() => {
    setVariantInputs((prev) => {
      const next: Record<string, { pieces: string; barcode: string }> = {};
      for (const color of selectedColors) {
        for (const size of selectedSizes) {
          const key = `${color}__${size}`;
          next[key] = prev[key] ?? { pieces: "0", barcode: "" };
        }
      }
      return next;
    });
  }, [selectedColors, selectedSizes]);

  const totalOpeningStock = useMemo(() => {
    return variantRows.reduce((sum, row) => {
      const n = parseInt(row.pieces, 10);
      return sum + (isNaN(n) || n < 0 ? 0 : n);
    }, 0);
  }, [variantRows]);

  const numericSellingPrice = parseFloat(sellingPrice) || 0;
  const numericCostPrice = parseFloat(costPrice) || 0;
  const numericMrp = parseFloat(mrp) || 0;
  const hasPriceLessCost = sellingPrice.trim() !== "" && costPrice.trim() !== "";
  const priceLessCost = numericSellingPrice - numericCostPrice;

  const toggleSize = (sz: string) => {
    setSelectedSizes((prev) =>
      prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
    );
  };

  const handleAddCustomSize = () => {
    const cleaned = customSizeInput.trim().toUpperCase();
    if (!cleaned) return;
    if (!availableSizes.includes(cleaned)) {
      setAvailableSizes((prev) => [...prev, cleaned]);
    }
    if (!selectedSizes.includes(cleaned)) {
      setSelectedSizes((prev) => [...prev, cleaned]);
    }
    setCustomSizeInput("");
  };

  const deleteSizeOption = (sz: string) => {
    setAvailableSizes((prev) => prev.filter((s) => s !== sz));
    setSelectedSizes((prev) => prev.filter((s) => s !== sz));
  };

  const toggleColor = (col: string) => {
    setSelectedColors((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const handleAddColor = () => {
    const cleaned = customColorInput.trim();
    if (!cleaned) return;
    const formatted =
      cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    if (!availableColors.some((c) => c.toLowerCase() === formatted.toLowerCase())) {
      setAvailableColors((prev) => [...prev, formatted]);
    }
    if (!selectedColors.some((c) => c.toLowerCase() === formatted.toLowerCase())) {
      setSelectedColors((prev) => [...prev, formatted]);
    }
    setCustomColorInput("");
  };

  const deleteColorOption = (colorToRemove: string) => {
    setAvailableColors((prev) => prev.filter((c) => c !== colorToRemove));
    setSelectedColors((prev) => prev.filter((c) => c !== colorToRemove));
  };

  const updateVariantField = (
    key: string,
    field: "pieces" | "barcode",
    value: string
  ) => {
    setVariantInputs((prev) => ({
      ...prev,
      [key]: {
        pieces: prev[key]?.pieces ?? "0",
        barcode: prev[key]?.barcode ?? "",
        [field]: value,
      },
    }));
  };

  const handleAutoGenerateSingleBarcode = (key: string) => {
    updateVariantField(key, "barcode", generateRetailBarcode("890"));
  };

  const handleAutoGenerateAllBarcodes = () => {
    setVariantInputs((prev) => {
      const next = { ...prev };
      for (const row of variantRows) {
        if (!next[row.key]?.barcode?.trim()) {
          next[row.key] = {
            pieces: next[row.key]?.pieces ?? "0",
            barcode: generateRetailBarcode("890"),
          };
        }
      }
      return next;
    });
  };

  const handleAutoGenerateSku = () => {
    const generated = generateSmartSku(
      category || department || "GAR",
      name || "ITEM"
    );
    setSku(generated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorDetails([]);
    setSuccessMsg(null);

    const issues: string[] = [];
    if (!name.trim()) issues.push("Product name is missing.");
    if (!sku.trim()) issues.push("Style / Product SKU is missing.");
    if (!category.trim()) issues.push("Category is not selected.");
    if (!sellingPrice || Number(sellingPrice) <= 0) {
      issues.push("Selling price must be greater than 0.");
    }
    if (costPrice && Number(costPrice) < 0) {
      issues.push("Cost price cannot be negative.");
    }
    if (selectedSizes.length === 0) issues.push("Select at least one size.");
    if (selectedColors.length === 0) issues.push("Select at least one colour.");

    if (issues.length > 0) {
      setErrorMsg(
        issues.length === 1
          ? issues[0]
          : `Please fix ${issues.length} fields before saving:`
      );
      setErrorDetails(issues.length > 1 ? issues : []);
      return;
    }

    setSaving(true);
    try {
      const cleanStyleSku = sku.trim().toUpperCase();
      const variantsPayload = variantRows.map((row, idx) => {
        const colCode = row.color
          .replace(/[^a-zA-Z0-9]/g, "")
          .slice(0, 3)
          .toUpperCase();
        const szCode = row.size.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
        return {
          sku: `${cleanStyleSku}-${colCode || "CLR"}-${szCode || idx + 1}`,
          barcode: row.barcode.trim() || null,
          size: row.size,
          color: row.color,
          price: numericSellingPrice,
          costPrice: numericCostPrice,
          stock: Math.max(0, parseInt(row.pieces, 10) || 0),
          isActive: true,
        };
      });

      const url = isEditMode
        ? `/api/admin/products/${editId}`
        : "/api/admin/products";
      const method = isEditMode ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isSuperAdmin && !isEditMode && targetShopId
            ? { shopId: targetShopId }
            : {}),
          name: name.trim(),
          sku: cleanStyleSku,
          barcode: null,
          category: category.trim(),
          price: numericSellingPrice,
          costPrice: numericCostPrice,
          size: selectedSizes.join(", "),
          color: selectedColors.join(", "),
          stock: totalOpeningStock,
          isActive: status === "ACTIVE",
          variants: variantsPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save product");
      }

      invalidateAdminCache("products");
      invalidateAdminCache("barcodes");
      invalidateAdminCache("dashboard");

      setSuccessMsg(
        isEditMode
          ? "Product updated successfully! Redirecting to products..."
          : "Product saved successfully! Redirecting to products..."
      );
      const statusParam = isEditMode ? "updated" : "created";
      const nameParam = encodeURIComponent(name.trim());
      setTimeout(() => {
        router.push(`/admin/products?status=${statusParam}&name=${nameParam}`);
        router.refresh();
      }, 300);
    } catch (err: any) {
      setErrorDetails([]);
      setErrorMsg(formatFriendlyError(err?.message));
    } finally {
      setSaving(false);
    }
  };

  if (loadingProduct) {
    return (
      <div className="max-w-6xl py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Loading product details...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl space-y-6 pb-10">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            href="/admin/products"
            className="mt-0.5 p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 transition shadow-xs"
            title="Back to Products"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {isEditMode ? "Edit Product" : "Add Product"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {isEditMode
                ? "Update garment style, pricing, size × colour variants, and stock."
                : "Create a garment style with pricing, size × colour variants, and opening stock."}
            </p>
          </div>
        </div>

        <Link
          href="/admin/barcodes"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold shadow-xs transition w-fit"
        >
          <Barcode className="w-4 h-4 text-indigo-600" />
          <span>Generate Barcodes</span>
        </Link>
      </div>

      {/* Auto-dismissing Popup Toast */}
      {(errorMsg || successMsg) && (
        <div className="fixed top-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md pointer-events-auto animate-in fade-in slide-in-from-top-3 duration-200">
          {errorMsg && (
            <div className="flex items-start gap-3 px-4 py-3.5 rounded-2xl bg-rose-600 text-white shadow-xl shadow-rose-900/20 border border-rose-500">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-100" />
              <div className="flex-1 min-w-0 text-xs sm:text-sm">
                <p className="font-bold">{errorMsg}</p>
                {errorDetails.length > 0 && (
                  <ul className="mt-1.5 space-y-0.5 list-disc list-inside text-rose-100 text-xs">
                    {errorDetails.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setErrorDetails([]);
                }}
                className="p-1 rounded-lg hover:bg-rose-500/60 text-rose-100 transition cursor-pointer shrink-0"
                aria-label="Close notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-emerald-600 text-white shadow-xl shadow-emerald-900/20 border border-emerald-500">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-100" />
              <p className="flex-1 text-xs sm:text-sm font-bold">{successMsg}</p>
              <button
                type="button"
                onClick={() => setSuccessMsg(null)}
                className="p-1 rounded-lg hover:bg-emerald-500/60 text-emerald-100 transition cursor-pointer shrink-0"
                aria-label="Close notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile / Tablet Sticky Compact Product Summary */}
      <div className="lg:hidden sticky top-14 z-20 -mx-1 px-1 py-1 bg-slate-50/90 backdrop-blur-md">
        <div className="bg-white border border-slate-200/90 rounded-2xl px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {name.trim() || "New garment"}
            </p>
            <p className="text-[11px] text-slate-500 font-mono truncate">
              {sku.trim() || "No SKU"} · {variantRows.length} variants · {totalOpeningStock} pcs
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs font-extrabold text-indigo-700">
              ₹{numericSellingPrice}
            </p>
            <p className="text-[10px] text-slate-400">
              {hasPriceLessCost ? `Margin ₹${priceLessCost.toFixed(0)}` : `MRP ₹${numericMrp}`}
            </p>
          </div>
        </div>
      </div>

      {/* Main 2-Column Form Layout */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 4-Step Flow */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Basic information */}
          <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  1. Basic information
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Details your staff use to find the item.
                </p>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200/70 shrink-0">
                Required first
              </span>
            </div>

            {isSuperAdmin && !isEditMode && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Target Shop *
                </label>
                <select
                  required
                  value={targetShopId}
                  onChange={(e) => setTargetShopId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-indigo-50/40 border border-indigo-200 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-600"
                >
                  {shops.length === 0 ? (
                    <option value="">No shops registered yet</option>
                  ) : (
                    shops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.city ? ` — ${s.city}` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Product name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Men's Cotton Casual Shirt"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Style / Product SKU <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoGenerateSku}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Auto
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  placeholder="e.g. SHIRT-001"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  One style SKU; each size/colour has its own barcode.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                >
                  <option value="">Choose category</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Brand
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Raymond / Local"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Supplier / Vendor
                </label>
                <input
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder="e.g. Shree Textiles"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>
            </div>
          </section>

          {/* 2. Pricing & tax */}
          <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. Pricing &amp; tax
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All prices in Indian rupees (₹).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Purchase cost / piece (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Selling price (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="899"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  MRP (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  placeholder="1199"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  GST rate
                </label>
                <select
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                >
                  {GST_RATES.map((rate) => (
                    <option key={rate.value || "empty"} value={rate.value}>
                      {rate.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  HSN code
                </label>
                <input
                  type="text"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  placeholder="e.g. 6205"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Low-stock alert at
                </label>
                <input
                  type="number"
                  min="0"
                  value={lowStockAlert}
                  onChange={(e) => setLowStockAlert(e.target.value)}
                  placeholder="3"
                  className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Choose the correct GST rate and HSN for your product. Selling price and MRP are treated as tax-inclusive.
            </p>
          </section>

          {/* 3. Sizes, colours & opening stock */}
          <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  3. Sizes, colours &amp; opening stock
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select sizes, add colours, then enter pieces for each combination.
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 shrink-0">
                {variantRows.length} variants
              </span>
            </div>

            {/* Available sizes */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                Available sizes <span className="text-rose-500">*</span>
              </label>

              <div className="flex flex-wrap gap-2">
                {availableSizes.map((sz) => {
                  const active = selectedSizes.includes(sz);
                  return (
                    <div
                      key={sz}
                      className={`inline-flex items-center rounded-xl text-xs font-semibold border transition ${
                        active
                          ? "bg-indigo-50 text-indigo-700 border-indigo-300 shadow-2xs"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSize(sz)}
                        className="pl-3.5 pr-1.5 py-1.5 cursor-pointer"
                      >
                        {sz}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSizeOption(sz)}
                        className={`pr-2 py-1.5 cursor-pointer transition ${
                          active
                            ? "text-indigo-400 hover:text-indigo-800"
                            : "text-slate-400 hover:text-rose-600"
                        }`}
                        aria-label={`Delete size ${sz}`}
                        title={`Delete ${sz}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 pt-1 max-w-sm">
                <input
                  type="text"
                  value={customSizeInput}
                  onChange={(e) => setCustomSizeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomSize();
                    }
                  }}
                  placeholder="Custom size"
                  className="min-w-0 flex-1 px-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
                <button
                  type="button"
                  onClick={handleAddCustomSize}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add size
                </button>
              </div>
            </div>

            {/* Available colours */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-700">
                Available colours <span className="text-rose-500">*</span>
              </label>

              {availableColors.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {availableColors.map((col) => {
                    const active = selectedColors.includes(col);
                    const hex = COLOR_HEX_MAP[col.toLowerCase()];
                    return (
                      <div
                        key={col}
                        className={`inline-flex items-center rounded-xl text-xs font-semibold border transition ${
                          active
                            ? "bg-indigo-50 text-indigo-700 border-indigo-300 shadow-2xs"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleColor(col)}
                          className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 cursor-pointer"
                        >
                          {hex && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                              style={{ backgroundColor: hex }}
                            />
                          )}
                          <span>{col}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteColorOption(col)}
                          className={`pr-2 py-1.5 cursor-pointer transition ${
                            active
                              ? "text-indigo-400 hover:text-indigo-800"
                              : "text-slate-400 hover:text-rose-600"
                          }`}
                          aria-label={`Delete colour ${col}`}
                          title={`Delete ${col}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1 max-w-md">
                <input
                  type="text"
                  value={customColorInput}
                  onChange={(e) => setCustomColorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddColor();
                    }
                  }}
                  placeholder="e.g. Navy Blue"
                  className="min-w-0 flex-1 px-3 py-2 bg-slate-50/60 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                />
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add colour
                </button>
              </div>
            </div>

            {/* Opening stock per variant */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Opening stock per variant
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Leave 0 for sizes not currently in stock. Each selected combination is a separate variant.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {variantRows.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoGenerateAllBarcodes}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto-generate barcodes</span>
                    </button>
                  )}
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    {totalOpeningStock} pieces
                  </span>
                </div>
              </div>

              {variantRows.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500">
                  Select at least one size and one colour above to configure opening stock.
                </div>
              ) : (
                <>
                  {/* Mobile Variant Cards (< sm) */}
                  <div className="sm:hidden space-y-2.5">
                    {variantRows.map((row) => (
                      <div
                        key={row.key}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-xs font-bold text-slate-900">
                              {row.size}
                            </span>
                            <span className="text-xs font-semibold text-slate-700">
                              {row.color}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-slate-500">Qty:</span>
                            <input
                              type="number"
                              min="0"
                              value={row.pieces}
                              onChange={(e) =>
                                updateVariantField(row.key, "pieces", e.target.value)
                              }
                              className="w-20 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs text-center font-semibold text-slate-900 focus:outline-none focus:border-indigo-600"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={row.barcode}
                            onChange={(e) =>
                              updateVariantField(row.key, "barcode", e.target.value)
                            }
                            placeholder="Barcode (optional — generate later)"
                            className="min-w-0 flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600"
                          />
                          <button
                            type="button"
                            onClick={() => handleAutoGenerateSingleBarcode(row.key)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-semibold shrink-0 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            Auto
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tablet & Desktop Table (>= sm) */}
                  <div className="hidden sm:block overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-slate-50 text-slate-500 text-[11px] font-bold border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-2.5">Size</th>
                          <th className="px-4 py-2.5">Colour</th>
                          <th className="px-4 py-2.5 w-32">Pieces</th>
                          <th className="px-4 py-2.5">Barcode (optional)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {variantRows.map((row) => (
                          <tr key={row.key} className="hover:bg-slate-50/60">
                            <td className="px-4 py-2.5 font-bold text-slate-900">
                              {row.size}
                            </td>
                            <td className="px-4 py-2.5 text-slate-700 font-medium">
                              {row.color}
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="number"
                                min="0"
                                value={row.pieces}
                                onChange={(e) =>
                                  updateVariantField(row.key, "pieces", e.target.value)
                                }
                                className="w-24 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-center font-semibold text-slate-900 focus:outline-none focus:border-indigo-600"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={row.barcode}
                                  onChange={(e) =>
                                    updateVariantField(row.key, "barcode", e.target.value)
                                  }
                                  placeholder="Generate later"
                                  className="w-full min-w-[140px] px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-indigo-600"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAutoGenerateSingleBarcode(row.key)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold shrink-0 cursor-pointer"
                                  title="Auto-generate barcode"
                                >
                                  <Sparkles className="w-3 h-3" />
                                  Auto
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs text-indigo-900 leading-relaxed">
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <p>
                  Barcode is <span className="font-bold">optional</span>. Save now and generate/print labels later from{" "}
                  <Link href="/admin/barcodes" className="font-bold underline hover:text-indigo-700">
                    Generate Barcodes
                  </Link>
                  . Stock changes do not generate new barcodes.
                </p>
              </div>
            </div>
          </section>

          {/* 4. Optional garment details & location */}
          <section className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOptionalDetails((prev) => !prev)}
              className="w-full px-5 sm:px-6 py-4 flex items-center justify-between text-left hover:bg-slate-50/70 transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                {showOptionalDetails ? (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                )}
                <span className="text-sm sm:text-base font-bold text-slate-900">
                  4. Optional garment details &amp; location
                </span>
              </div>
              <span className="text-xs text-slate-400 font-medium">
                {showOptionalDetails ? "Hide" : "Expand"}
              </span>
            </button>

            {showOptionalDetails && (
              <div className="px-5 sm:px-6 pb-6 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Fabric / Material
                  </label>
                  <input
                    type="text"
                    value={fabric}
                    onChange={(e) => setFabric(e.target.value)}
                    placeholder="Cotton, Denim, Polyester"
                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Fit
                  </label>
                  <select
                    value={fit}
                    onChange={(e) => setFit(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                  >
                    <option value="">Select fit</option>
                    <option value="Regular Fit">Regular Fit</option>
                    <option value="Slim Fit">Slim Fit</option>
                    <option value="Relaxed Fit">Relaxed Fit</option>
                    <option value="Oversized">Oversized</option>
                    <option value="Tailored">Tailored</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Season / Collection
                  </label>
                  <input
                    type="text"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    placeholder="Summer 2026"
                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Rack / Shelf location
                  </label>
                  <input
                    type="text"
                    value={rackLocation}
                    onChange={(e) => setRackLocation(e.target.value)}
                    placeholder="Aisle A · Rack 2"
                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Notes
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Care instructions, pattern, etc."
                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-indigo-600 transition resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as "ACTIVE" | "INACTIVE")}
                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-600 transition"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              </div>
            )}
          </section>

          {/* Bottom Action Bar */}
          <div className="bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 sticky bottom-[4.5rem] lg:bottom-4 z-20">
            <p className="text-xs text-slate-500">
              Products are saved directly to your store inventory.
            </p>
            <div className="flex items-center gap-2.5 justify-end">
              <Link
                href="/admin/products"
                className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {saving
                    ? isEditMode
                      ? "Updating..."
                      : "Saving..."
                    : isEditMode
                    ? "Update Product"
                    : "Save Product"}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Sticky Summary Sidebar */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20 self-start">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Product summary
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 truncate">
                {name.trim() || "New garment"}
              </p>
            </div>

            <div className="divide-y divide-slate-100 text-xs sm:text-sm">
              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">Style SKU</span>
                <span className="font-bold text-slate-900 font-mono">
                  {sku.trim() || "—"}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">Size × colour variants</span>
                <span className="font-bold text-slate-900">
                  {variantRows.length}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">Opening stock</span>
                <span className="font-bold text-slate-900">
                  {totalOpeningStock} pcs
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">Sale price</span>
                <span className="font-bold text-slate-900">
                  ₹{numericSellingPrice}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">MRP</span>
                <span className="font-bold text-slate-900">
                  ₹{numericMrp}
                </span>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-slate-500">Price less cost / piece</span>
                <span
                  className={`font-bold ${
                    hasPriceLessCost
                      ? priceLessCost >= 0
                        ? "text-emerald-600"
                        : "text-rose-600"
                      : "text-slate-900"
                  }`}
                >
                  {hasPriceLessCost ? `₹${priceLessCost.toFixed(0)}` : "—"}
                </span>
              </div>
            </div>

            <Link
              href="/admin/barcodes"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs sm:text-sm font-semibold border border-indigo-100 transition"
            >
              <Barcode className="w-4 h-4" />
              <span>Open barcode generation</span>
            </Link>
          </div>

          <div className="bg-amber-50/80 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-2.5 text-xs text-amber-900 leading-relaxed">
            <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p>
              <span className="font-bold">Owner tip:</span> A single style with 3 sizes and 2 colours becomes 6 separately tracked variants.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}

export default function AddProductPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Loading...</p>
        </div>
      }
    >
      <AddOrEditProductContent />
    </Suspense>
  );
}
