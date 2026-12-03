"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Camera,
  Search,
  ScanLine,
  Package,
  Tag,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Printer,
  ShoppingBag,
  Volume2,
  RotateCcw,
} from "lucide-react";
import { playScannerBeep } from "@/lib/sound";
import BarcodeRenderer from "./BarcodeRenderer";

interface MatchedProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  category: string;
  price: number | string;
  stock: number;
  isActive: boolean;
  variants?: any[];
}

interface MatchedVariant {
  id: string;
  sku: string;
  barcode: string | null;
  size: string;
  color: string;
  price: number;
  costPrice: number;
  stock: number;
  isActive: boolean;
}

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct?: (product: MatchedProduct, variant?: MatchedVariant | null) => void;
  onOpenLabelModal?: (product: any) => void;
  actionButtonLabel?: string;
  autoStartCamera?: boolean;
  autoAddOnScan?: boolean;
}

export default function BarcodeScannerModal({
  isOpen,
  onClose,
  onSelectProduct,
  onOpenLabelModal,
  actionButtonLabel = "Add to Cart / Bill",
  autoStartCamera = false,
  autoAddOnScan = false,
}: BarcodeScannerModalProps) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scannedProduct, setScannedProduct] = useState<MatchedProduct | null>(null);
  const [scannedVariant, setScannedVariant] = useState<MatchedVariant | null>(null);
  const [matchType, setMatchType] = useState<"PRODUCT" | "VARIANT" | null>(null);

  // Fast Scan State
  const [fastScanMode, setFastScanMode] = useState(autoAddOnScan);
  const [fastAddedMessage, setFastAddedMessage] = useState<string | null>(null);
  const [fastAddedCount, setFastAddedCount] = useState(0);

  // Camera State
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [detectorStatus, setDetectorStatus] = useState<"checking" | "supported" | "unsupported">("checking");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scanIntervalRef = useRef<any>(null);
  const lastScannedCodeRef = useRef<string>("");
  const lastScannedTimeRef = useRef<number>(0);
  const fastScanModeRef = useRef<boolean>(autoAddOnScan);

  useEffect(() => {
    fastScanModeRef.current = fastScanMode;
  }, [fastScanMode]);

  // Ensure stream is attached whenever camera becomes active and video element mounts
  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) {
      const video = videoRef.current;
      video.srcObject = streamRef.current;
      video.play().catch((err) => {
        console.warn("Camera video playback error:", err);
      });
    }
  }, [isCameraActive]);

  // Focus input or auto-start camera when modal opens
  useEffect(() => {
    if (isOpen) {
      setFastScanMode(autoAddOnScan);
      setFastAddedCount(0);
      setFastAddedMessage(null);
      if (autoStartCamera) {
        startCamera();
      } else {
        setTimeout(() => {
          inputRef.current?.focus();
        }, 150);
      }
    } else {
      stopCamera();
      resetState();
    }
  }, [isOpen]);

  const resetState = () => {
    setCode("");
    setError(null);
    setScannedProduct(null);
    setScannedVariant(null);
    setMatchType(null);
  };

  // Start Camera Stream
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Camera not supported on this browser or connection.");
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
      } catch (err) {
        // Fallback to basic video constraint if environment facingMode fails
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }

      streamRef.current = stream;
      setIsCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch (playErr) {
          console.warn("Video play error:", playErr);
        }
      }

      // Start BarcodeDetector loop if supported by browser
      if ("BarcodeDetector" in window) {
        try {
          const supported = await (window as any).BarcodeDetector.getSupportedFormats();
          const targetFormats = ["code_128", "ean_13", "ean_8", "upc_a", "upc_e", "qr_code", "code_39"];
          const formatsToUse = targetFormats.filter((f) => supported.includes(f));

          if (formatsToUse.length === 0) {
            setDetectorStatus("unsupported");
          } else {
            setDetectorStatus("supported");
            const barcodeDetector = new (window as any).BarcodeDetector({
              formats: formatsToUse,
            });

            scanIntervalRef.current = setInterval(async () => {
              if (videoRef.current && videoRef.current.readyState >= 2) {
                try {
                  const barcodes = await barcodeDetector.detect(videoRef.current);
                  if (barcodes && barcodes.length > 0) {
                    const detectedCode = barcodes[0].rawValue?.trim();
<<<<<<< HEAD
                    const now = Date.now();
                    if (
                      detectedCode &&
                      (detectedCode !== lastScannedCodeRef.current ||
                        now - lastScannedTimeRef.current > 1500)
                    ) {
                      lastScannedCodeRef.current = detectedCode;
                      lastScannedTimeRef.current = now;
                      if (!fastScanModeRef.current) {
                        stopCamera();
                      }
=======
                    if (detectedCode) {
                      stopCamera();
>>>>>>> 017b3fad405fa377643c8b65af5e1857edeba4f8
                      handleLookup(detectedCode);
                    }
                  }
                } catch (err) {
                  // Ignore single frame detect error
                }
              }
<<<<<<< HEAD
            }, 150);
=======
            }, 250);
>>>>>>> 017b3fad405fa377643c8b65af5e1857edeba4f8
          }
        } catch (detectorErr) {
          console.warn("BarcodeDetector initialization failed:", detectorErr);
          setDetectorStatus("unsupported");
        }
      } else {
        setDetectorStatus("unsupported");
      }
    } catch (err: any) {
      console.warn("Camera access failed:", err);
      setCameraError(err.message || "Could not access camera. Please enter barcode manually.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  // Perform Barcode / SKU Lookup
  const handleLookup = async (searchCode: string) => {
    const trimmed = searchCode.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setCode(trimmed);

    try {
      const res = await fetch(`/api/admin/products/lookup?code=${encodeURIComponent(trimmed)}`);
      const data = await res.json();

      if (!res.ok || !data.found) {
        playScannerBeep(false);
        setError(data.error || `No product found for barcode "${trimmed}"`);
        setScannedProduct(null);
        setScannedVariant(null);
        return;
      }

      // Successful Scan!
      playScannerBeep(true);

      if (fastScanModeRef.current && onSelectProduct) {
        const variant = data.matchedVariant || null;
        onSelectProduct(data.product, variant);
        const variantLabel = variant ? ` (${variant.size}/${variant.color})` : "";
        setFastAddedCount((c) => c + 1);
        setFastAddedMessage(`Added ${data.product.name}${variantLabel} to bill!`);
        setCode("");
        setTimeout(() => setFastAddedMessage(null), 2500);
        return;
      }

      setScannedProduct(data.product);
      setScannedVariant(data.matchedVariant || null);
      setMatchType(data.matchType);
    } catch (err: any) {
      playScannerBeep(false);
      setError(err.message || "Failed to search product barcode");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code) {
      handleLookup(code);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200/80 flex flex-col max-h-[95dvh] sm:max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-200 shrink-0">
              <ScanLine className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base truncate">
                Barcode Scanner & Product Info
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Point camera at tag or type barcode / SKU to add items
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200/60 transition shrink-0 cursor-pointer"
            title="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Barcode Input & Scanner Mode Bar */}
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Scan barcode gun or type SKU / barcode..."
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:bg-white focus:outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 transition"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={loading || !code.trim()}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Lookup"}
                </button>

                <button
                  type="button"
                  onClick={isCameraActive ? stopCamera : startCamera}
                  className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isCameraActive
                      ? "bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100"
                      : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                  }`}
                  title="Toggle Camera Barcode Scanner"
                >
                  <Camera className="w-4 h-4" />
                  <span>{isCameraActive ? "Stop Cam" : "Start Cam"}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="hidden sm:inline">Hardware barcode guns work automatically on scan</span>
              <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-3">
                {onSelectProduct && (
                  <button
                    type="button"
                    onClick={() => setFastScanMode((prev) => !prev)}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border transition cursor-pointer ${
                      fastScanMode
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-50 text-slate-500 border-slate-200"
                    }`}
                    title="When ON, scanned items are added to the bill immediately without stopping the camera"
                  >
                    ⚡ Fast Auto-Add: {fastScanMode ? "ON" : "OFF"}
                  </button>
                )}
                <span className="flex items-center gap-1 text-slate-500 font-medium">
                  <Volume2 className="w-3.5 h-3.5 text-indigo-500" /> Beep ON
                </span>
              </div>
            </div>
          </form>

          {/* Fast-Added Success Toast */}
          {fastAddedMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold flex items-center justify-between gap-2 animate-in fade-in duration-150 shadow-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{fastAddedMessage}</span>
              </div>
              <span className="bg-emerald-600 text-white text-[10px] px-2.5 py-0.5 rounded-full shrink-0">
                {fastAddedCount} added
              </span>
            </div>
          )}

          {/* Big Responsive Camera Viewfinder */}
          {isCameraActive && (
            <div className="relative rounded-2xl overflow-hidden bg-slate-950 border-2 border-indigo-500/80 min-h-[260px] sm:min-h-[360px] md:min-h-[400px] aspect-[4/3] sm:aspect-video w-full flex items-center justify-center shadow-xl">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={() => {
                  videoRef.current?.play().catch(() => {});
                }}
                className="w-full h-full object-cover"
              />

              {/* Top-left Live Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 bg-black/65 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/15">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>LIVE CAMERA</span>
              </div>

              {/* Scan Reticle & Laser Line Overlay */}
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6 sm:p-10">
                <div className="w-full max-w-sm sm:max-w-md h-36 sm:h-48 border border-white/40 bg-white/[0.03] rounded-2xl relative shadow-2xl">
                  {/* Corner brackets */}
                  <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-indigo-400 rounded-tl-lg" />
                  <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-indigo-400 rounded-tr-lg" />
                  <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-indigo-400 rounded-bl-lg" />
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-indigo-400 rounded-br-lg" />

                  {/* Animated laser scan line */}
                  <div className="w-[94%] left-[3%] h-0.5 bg-rose-500 shadow-[0_0_12px_2px_rgba(244,63,94,0.85)] animate-pulse absolute top-1/2 -translate-y-1/2 rounded-full" />
                </div>
                <p className="text-white text-[11px] sm:text-xs font-semibold mt-4 bg-black/70 px-4 py-1.5 rounded-full backdrop-blur-md border border-white/10">
                  Align product barcode inside the box
                </p>
              </div>
            </div>
          )}

          {/* Camera Scan Guidance & Detection Status */}
          {isCameraActive && detectorStatus === "unsupported" && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Live Camera Barcode Auto-Detect Unavailable in this Browser</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Your phone browser does not support the native 1D barcode scanner API. You can simply type the code (e.g. <strong className="font-mono text-indigo-700">MEN-TES-8600-NAV-XL</strong>) in the box above and tap <strong>Lookup</strong> to add it instantly!
                </p>
              </div>
            </div>
          )}

          {isCameraActive && detectorStatus === "supported" && (
            <div className="p-2.5 bg-indigo-50/70 border border-indigo-100 rounded-xl text-[11px] text-indigo-900 flex flex-col sm:flex-row sm:items-center justify-between gap-1 animate-in fade-in">
              <span>⚡ Align the barcode lines within the box.</span>
              <span className="text-[10px] text-indigo-600 font-medium">Tip: Screen glare & pixel flicker reduce accuracy. Printed tags scan best.</span>
            </div>
          )}

          {cameraError && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{cameraError}</span>
            </div>
          )}

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Product Not Found</p>
                <p>{error}</p>
              </div>
            </div>
          )}

          {/* Scanned Product Info Display Card */}
          {scannedProduct && (
            <div className="border border-indigo-100 bg-indigo-50/30 rounded-2xl p-5 space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
              {/* Product Header */}
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-md">
                    {scannedProduct.category}
                  </span>
                  <h4 className="text-base font-bold text-slate-900 mt-1">
                    {scannedProduct.name}
                  </h4>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    SKU: {scannedProduct.sku}
                  </p>
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase text-slate-400 block font-semibold">
                    Current Price
                  </span>
                  <span className="text-xl font-extrabold text-indigo-600">
                    ₹
                    {Number(
                      scannedVariant ? scannedVariant.price : scannedProduct.price
                    ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Matched Variant Highlight (if matched specific size/color combo) */}
              {scannedVariant && (
                <div className="bg-white border border-indigo-200 rounded-xl p-3.5 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-indigo-600" />
                      Matched Variant Details
                    </span>
                    <span className="font-mono text-slate-500 text-[11px]">
                      {scannedVariant.sku}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        SIZE
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {scannedVariant.size}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        COLOR
                      </span>
                      <span className="text-xs font-bold text-slate-900">
                        {scannedVariant.color}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">
                        STOCK
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          scannedVariant.stock > 5
                            ? "text-emerald-600"
                            : scannedVariant.stock > 0
                            ? "text-amber-600"
                            : "text-rose-600"
                        }`}
                      >
                        {scannedVariant.stock > 0
                          ? `${scannedVariant.stock} in store`
                          : "Out of Stock"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* All Product Variants Matrix */}
              {scannedProduct.variants && scannedProduct.variants.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>All Available Sizes & Colors in Store</span>
                    <span className="text-[11px] text-slate-400">
                      {scannedProduct.variants.length} combinations
                    </span>
                  </div>

                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                    {scannedProduct.variants.map((v: any) => {
                      const isCurrentMatched = scannedVariant?.id === v.id;
                      return (
                        <div
                          key={v.id}
                          className={`flex items-center justify-between p-2 rounded-lg text-xs transition ${
                            isCurrentMatched
                              ? "bg-indigo-600 text-white font-semibold shadow-sm"
                              : "bg-white text-slate-700 border border-slate-100 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold border border-current">
                              {v.size}
                            </span>
                            <span>{v.color}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-[11px]">
                              ₹{Number(v.price).toFixed(2)}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                isCurrentMatched
                                  ? "bg-indigo-700 text-white"
                                  : v.stock > 0
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {v.stock > 0 ? `${v.stock} left` : "Out"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Barcode Tag Preview inside Info Card */}
              <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Product Barcode
                  </span>
                  <span className="text-xs font-mono font-bold text-slate-800">
                    {scannedVariant?.barcode || scannedProduct.barcode || scannedProduct.sku}
                  </span>
                </div>
                <BarcodeRenderer
                  value={
                    scannedVariant?.barcode ||
                    scannedProduct.barcode ||
                    scannedProduct.sku
                  }
                  height={28}
                  moduleWidth={1.2}
                  showText={false}
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row gap-2">
                {onSelectProduct && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProduct(scannedProduct, scannedVariant);
                      resetState();
                      inputRef.current?.focus();
                    }}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-indigo-100 transition active:scale-95"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{actionButtonLabel}</span>
                  </button>
                )}

                {onOpenLabelModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenLabelModal({
                        name: scannedProduct.name,
                        category: scannedProduct.category,
                        sku: scannedVariant ? scannedVariant.sku : scannedProduct.sku,
                        barcode:
                          scannedVariant?.barcode ||
                          scannedProduct.barcode ||
                          scannedProduct.sku,
                        price: scannedVariant ? scannedVariant.price : scannedProduct.price,
                        size: scannedVariant?.size || null,
                        color: scannedVariant?.color || null,
                      });
                    }}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-xl transition"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    <span>Print Label</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    resetState();
                    inputRef.current?.focus();
                  }}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs rounded-xl transition"
                  title="Scan next barcode"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Scan Next</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-3 sm:px-6 sm:py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 text-xs text-slate-500 shrink-0">
          <span className="truncate text-[11px] sm:text-xs">
            Press Enter after typing or scan with camera
          </span>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className={`px-5 py-2 font-bold rounded-xl transition cursor-pointer shrink-0 ${
              fastAddedCount > 0
                ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                : "bg-slate-200/70 hover:bg-slate-200 text-slate-700"
            }`}
          >
            {fastAddedCount > 0 ? `Done (${fastAddedCount} Added)` : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
