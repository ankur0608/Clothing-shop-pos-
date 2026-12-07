"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Printer,
  CheckCircle2,
  RotateCcw,
  MessageCircle,
  Phone,
  Download,
} from "lucide-react";
import { downloadInvoicePdf } from "@/lib/invoice-pdf";

export interface BillOrderItem {
  id?: string;
  productName: string;
  sku: string;
  barcode?: string | null;
  size?: string | null;
  color?: string | null;
  price: number;
  quantity: number;
  total: number;
}

export interface BillOrderData {
  id?: string;
  orderNumber: string;
  customerName?: string | null;
  customerPhone?: string | null;
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  taxRate?: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: string;
  amountPaid?: number;
  changeReturned?: number;
  createdAt?: string;
  items: BillOrderItem[];
  cashierName?: string;
}

interface PaymentBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: BillOrderData | null;
  storeName?: string;
  storeAddress?: string;
  storePhone?: string;
  gstin?: string;
  onStartNewSale?: () => void;
}

interface ShopProfile {
  name?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  mobile?: string | null;
  gstin?: string | null;
}

/**
 * Normalizes a phone number into digits suitable for wa.me links.
 * Prepends country code 91 for standard 10-digit Indian mobile numbers.
 */
function formatWhatsAppNumber(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) {
    return null;
  }
  return digits;
}

/**
 * Formats an order into a readable WhatsApp invoice message.
 */
function buildWhatsAppInvoiceText(params: {
  order: BillOrderData;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  gstin: string;
  formattedDate: string;
  formattedTime: string;
  pdfUrl?: string;
}): string {
  const {
    order,
    storeName,
    storeAddress,
    storePhone,
    gstin,
    formattedDate,
    formattedTime,
    pdfUrl,
  } = params;

  const contactParts = [
    storePhone ? `Ph: ${storePhone}` : "",
    gstin ? `GSTIN: ${gstin}` : "",
  ].filter(Boolean);

  const lines: string[] = [
    `*${storeName}*`,
    ...(storeAddress ? [storeAddress] : []),
    ...(contactParts.length > 0 ? [contactParts.join(" | ")] : []),
    "--------------------------------",
    `*Invoice No:* ${order.orderNumber}`,
    `*Date:* ${formattedDate}, ${formattedTime}`,
    `*Customer:* ${order.customerName || "Walk-in Customer"}`,
    "--------------------------------",
    "*Items:*",
  ];

  for (const item of order.items) {
    const variantParts = [item.size, item.color].filter(Boolean);
    const variantSuffix = variantParts.length > 0 ? ` (${variantParts.join(", ")})` : "";
    lines.push(
      `• ${item.productName}${variantSuffix} × ${item.quantity} = ₹${Number(item.total).toFixed(2)}`
    );
  }

  lines.push("--------------------------------");
  lines.push(`Subtotal: ₹${Number(order.subtotal).toFixed(2)}`);

  if (order.discountAmount > 0) {
    const couponLabel = order.couponCode ? ` (${order.couponCode})` : "";
    lines.push(`Discount${couponLabel}: -₹${Number(order.discountAmount).toFixed(2)}`);
  }

  if (order.taxAmount > 0) {
    lines.push(`GST / Tax (${order.taxRate || 0}%): ₹${Number(order.taxAmount).toFixed(2)}`);
  }

  lines.push(`*Grand Total: ₹${Number(order.totalAmount).toFixed(2)}*`);
  lines.push(`Payment: ${order.paymentMethod}`);

  if (order.paymentMethod === "CASH" && order.amountPaid && order.amountPaid > 0) {
    lines.push(
      `Cash Tendered: ₹${Number(order.amountPaid).toFixed(2)} | Change: ₹${Number(
        order.changeReturned || 0
      ).toFixed(2)}`
    );
  }

  lines.push("--------------------------------");
  if (pdfUrl) {
    lines.push(`*Download Invoice PDF:* ${pdfUrl}`);
    lines.push("--------------------------------");
  }
  lines.push("Thank you for shopping with us!");
  lines.push("Returns/Exchanges accepted within 7 days with bill & tag.");

  return lines.join("\n");
}

export default function PaymentBillModal({
  isOpen,
  onClose,
  order,
  storeName,
  storeAddress,
  storePhone,
  gstin,
  onStartNewSale,
}: PaymentBillModalProps) {
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [pdfNotice, setPdfNotice] = useState("");
  const [shopProfile, setShopProfile] = useState<ShopProfile | null>(null);
  const whatsappInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch("/api/admin/shop", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.shop) {
          setShopProfile(data.shop);
        }
      })
      .catch(() => {
        // Keep existing state if shop profile fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && order) {
      setWhatsappPhone(order.customerPhone || "");
      setPhoneError("");
      setPdfNotice("");
    }
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  const formattedProfileAddress = shopProfile
    ? [shopProfile.address, shopProfile.city, shopProfile.state, shopProfile.pincode]
        .filter((part): part is string => Boolean(part && part.trim()))
        .join(", ")
    : "";

  const resolvedStoreName = storeName || shopProfile?.name || "CLOTHING SHOP POS";
  const resolvedStoreAddress = storeAddress ?? formattedProfileAddress;
  const resolvedStorePhone = storePhone ?? shopProfile?.mobile ?? "";
  const resolvedGstin = gstin ?? shopProfile?.gstin ?? "";

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

  const formattedTime = order.createdAt
    ? new Date(order.createdAt).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : new Date().toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      });

  const handleDownloadPdf = () => {
    const fileName = downloadInvoicePdf({
      order,
      storeName: resolvedStoreName,
      storeAddress: resolvedStoreAddress,
      storePhone: resolvedStorePhone,
      gstin: resolvedGstin,
      formattedDate,
      formattedTime,
    });
    setPdfNotice(`Saved ${fileName} to Downloads.`);
    return fileName;
  };

  const handleSendWhatsApp = () => {
    const formattedPhone = formatWhatsAppNumber(whatsappPhone);
    if (!formattedPhone) {
      setPhoneError("Please enter a valid 10-digit WhatsApp number.");
      whatsappInputRef.current?.focus();
      return;
    }

    setPhoneError("");
    const pdfUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/api/invoice/${encodeURIComponent(order.orderNumber)}/pdf`
        : "";

    setPdfNotice("Opened WhatsApp with invoice details & PDF link!");

    const invoiceText = pdfUrl
      ? `Download Invoice PDF: ${pdfUrl}`
      : `Invoice No: ${order.orderNumber}`;

    const whatsappUrl = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(invoiceText)}`;
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    onClose();
    onStartNewSale?.();
  };

  return (
    <>
      {/* Thermal & Standard Print CSS */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #pos-printable-bill,
          #pos-printable-bill * {
            visibility: visible;
          }
          #pos-printable-bill {
            position: absolute;
            left: 0;
            top: 0;
            width: 80mm;
            max-width: 80mm;
            margin: 0 auto;
            padding: 8px 12px;
            background: white !important;
            color: black !important;
            font-family: monospace, sans-serif !important;
          }
          @page {
            size: 80mm auto;
            margin: 0;
          }
        }
      `}</style>

      {/* Hidden printable receipt for thermal / laser printers */}
      <div id="pos-printable-bill" className="hidden print:block text-black bg-white">
        <div className="text-center border-b border-black pb-2 mb-2">
          <h2 className="text-base font-black tracking-wider uppercase">{resolvedStoreName}</h2>
          {resolvedStoreAddress && (
            <p className="text-[11px] leading-tight">{resolvedStoreAddress}</p>
          )}
          {(resolvedStorePhone || resolvedGstin) && (
            <p className="text-[10px]">
              {[
                resolvedStorePhone ? `Ph: ${resolvedStorePhone}` : "",
                resolvedGstin ? `GST: ${resolvedGstin}` : "",
              ]
                .filter(Boolean)
                .join(" | ")}
            </p>
          )}
        </div>

        <div className="text-[10px] border-b border-black pb-1 mb-2">
          <div className="flex justify-between">
            <span>Bill: {order.orderNumber}</span>
            <span>{formattedDate} {formattedTime}</span>
          </div>
          <div className="flex justify-between">
            <span>Customer: {order.customerName || "Walk-in"}</span>
            {order.customerPhone && <span>Ph: {order.customerPhone}</span>}
          </div>
        </div>

        {/* Item Table */}
        <table className="w-full text-[10px] mb-2">
          <thead>
            <tr className="border-b border-black">
              <th className="text-left pb-1">Item</th>
              <th className="text-center pb-1">Qty</th>
              <th className="text-right pb-1">Price</th>
              <th className="text-right pb-1">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it, idx) => (
              <tr key={idx} className="border-b border-dotted border-gray-400">
                <td className="py-1">
                  <div className="font-bold leading-tight">{it.productName}</div>
                  {(it.size || it.color) && (
                    <div className="text-[9px] text-gray-700">
                      {it.size ? `Size:${it.size} ` : ""}{it.color ? `Color:${it.color}` : ""}
                    </div>
                  )}
                </td>
                <td className="text-center py-1">{it.quantity}</td>
                <td className="text-right py-1">₹{Number(it.price).toFixed(2)}</td>
                <td className="text-right py-1 font-bold">₹{Number(it.total).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="text-[10px] space-y-0.5 border-t border-black pt-1 mb-2">
          <div className="flex justify-between">
            <span>Subtotal:</span>
            <span>₹{Number(order.subtotal).toFixed(2)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between font-bold">
              <span>Discount {order.couponCode ? `(${order.couponCode})` : ""}:</span>
              <span>-₹{Number(order.discountAmount).toFixed(2)}</span>
            </div>
          )}
          {order.taxAmount > 0 && (
            <div className="flex justify-between">
              <span>GST / Tax ({order.taxRate || 0}%):</span>
              <span>₹{Number(order.taxAmount).toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-xs font-black border-t border-black pt-1">
            <span>GRAND TOTAL:</span>
            <span>₹{Number(order.totalAmount).toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-[10px] pt-1">
            <span>Payment ({order.paymentMethod}):</span>
            <span>₹{Number(order.amountPaid || order.totalAmount).toFixed(2)}</span>
          </div>
          {order.changeReturned ? (
            <div className="flex justify-between text-[10px]">
              <span>Change Returned:</span>
              <span>₹{Number(order.changeReturned).toFixed(2)}</span>
            </div>
          ) : null}
        </div>

        <div className="text-center text-[9px] border-t border-black pt-1">
          <p className="font-bold">THANK YOU FOR SHOPPING WITH US!</p>
          <p>Goods once sold can be exchanged within 7 days with bill & tag.</p>
        </div>
      </div>

      {/* Screen Interactive Bill Modal */}
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 print:hidden animate-in fade-in duration-200">
        <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100 flex flex-col max-h-[92vh]">
          {/* Header */}
          <div className="bg-emerald-600 text-white p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-extrabold text-base leading-tight">
                  Sale Completed & Bill Generated!
                </h3>
                <p className="text-emerald-100 text-xs">
                  Invoice {order.orderNumber} • Stock auto-updated
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Bill Body (Scrollable Receipt View) */}
          <div className="p-6 overflow-y-auto space-y-5 bg-slate-50/50">
            {/* Receipt Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 relative">
              {/* Receipt Header */}
              <div className="text-center border-b border-dashed border-slate-200 pb-3">
                <span className="text-[11px] font-black uppercase tracking-widest text-indigo-600 block">
                  {resolvedStoreName}
                </span>
                {resolvedStoreAddress && (
                  <p className="text-xs text-slate-500 mt-0.5">{resolvedStoreAddress}</p>
                )}
                {(resolvedStorePhone || resolvedGstin) && (
                  <p className="text-[11px] text-slate-400">
                    {[
                      resolvedStorePhone ? `Tel: ${resolvedStorePhone}` : "",
                      resolvedGstin ? `GSTIN: ${resolvedGstin}` : "",
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                )}
              </div>

              {/* Invoice Meta */}
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Invoice No.
                  </span>
                  <span className="font-bold text-slate-900 font-mono">
                    {order.orderNumber}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Date & Time
                  </span>
                  <span className="font-medium text-slate-700">
                    {formattedDate}, {formattedTime}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Customer
                  </span>
                  <span className="font-semibold text-slate-800 truncate block">
                    {order.customerName || "Walk-in Customer"}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Payment Method
                  </span>
                  <span className="inline-block px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[11px]">
                    {order.paymentMethod}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  Purchased Items ({order.items.reduce((s, i) => s + (i.quantity || 1), 0)})
                </span>
                <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto pr-1">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between text-xs">
                      <div className="min-w-0 pr-2">
                        <p className="font-bold text-slate-900 truncate">
                          {item.productName}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                          {item.size && (
                            <span className="bg-slate-100 text-slate-700 font-semibold px-1.5 py-0.2 rounded text-[10px]">
                              {item.size}
                            </span>
                          )}
                          {item.color && (
                            <span className="bg-slate-100 text-slate-700 font-medium px-1.5 py-0.2 rounded text-[10px]">
                              {item.color}
                            </span>
                          )}
                          <span className="font-mono text-slate-400">
                            {item.quantity} × ₹{Number(item.price).toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <span className="font-bold text-slate-900 whitespace-nowrap">
                        ₹{Number(item.total).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals Breakdown */}
              <div className="border-t border-dashed border-slate-200 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span>₹{Number(order.subtotal).toFixed(2)}</span>
                </div>
                {order.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>
                      Discount {order.couponCode ? `(Coupon: ${order.couponCode})` : ""}:
                    </span>
                    <span>-₹{Number(order.discountAmount).toFixed(2)}</span>
                  </div>
                )}
                {order.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>GST / Tax ({order.taxRate || 0}%):</span>
                    <span>₹{Number(order.taxAmount).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-sm font-black text-slate-900 border-t border-slate-200 pt-2">
                  <span>Grand Total:</span>
                  <span className="text-lg text-indigo-600">
                    ₹{Number(order.totalAmount).toFixed(2)}
                  </span>
                </div>

                {order.paymentMethod === "CASH" && order.amountPaid && order.amountPaid > 0 && (
                  <div className="bg-slate-50 p-2 rounded-lg flex justify-between text-[11px] text-slate-600 mt-1">
                    <span>Cash Tendered: ₹{Number(order.amountPaid).toFixed(2)}</span>
                    <span className="font-bold text-emerald-700">
                      Change: ₹{Number(order.changeReturned || 0).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              {/* Shop Footer Policy */}
              <div className="border-t border-dashed border-slate-200 text-center text-[10px] text-slate-400 pt-3">
                Thank you for your visit! Returns/Exchanges accepted within 7 days.
              </div>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="p-4 bg-white border-t border-slate-100 space-y-3">
            {/* Optional Manual WhatsApp Invoice Section */}
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="whatsapp-invoice-phone"
                  className="text-[11px] font-bold text-emerald-900 flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Send Invoice on WhatsApp (Optional)</span>
                </label>
                <span className="text-[10px] text-emerald-700 font-medium">
                  Manual click only
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    ref={whatsappInputRef}
                    id="whatsapp-invoice-phone"
                    type="tel"
                    value={whatsappPhone}
                    onChange={(e) => {
                      setWhatsappPhone(e.target.value);
                      if (phoneError) setPhoneError("");
                    }}
                    placeholder="Customer WhatsApp number (e.g. 9876543210)"
                    className="w-full pl-8 pr-7 py-2 bg-white border border-emerald-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition"
                  />
                  {whatsappPhone && (
                    <button
                      type="button"
                      onClick={() => {
                        setWhatsappPhone("");
                        setPhoneError("");
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                      title="Clear number"
                    >
                      ×
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="flex items-center justify-center gap-1.5 py-2 px-3.5 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-xs rounded-xl shadow-sm transition active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Link + WhatsApp</span>
                </button>
              </div>

              {phoneError && (
                <p className="text-[11px] font-medium text-rose-600">{phoneError}</p>
              )}
              {pdfNotice && !phoneError && (
                <p className="text-[11px] font-medium text-emerald-700">{pdfNotice}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="flex items-center justify-center gap-1.5 py-3 px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-2xl transition active:scale-95 cursor-pointer"
                title="Download Invoice PDF"
              >
                <Download className="w-4 h-4" />
                <span>PDF</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-slate-900 hover:bg-black text-white font-bold text-xs rounded-2xl shadow-sm transition active:scale-95 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Bill</span>
              </button>

              {onStartNewSale && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartNewSale();
                  }}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-2xl shadow-md shadow-indigo-100 transition active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>New Sale</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
