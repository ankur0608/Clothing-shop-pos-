import { jsPDF } from "jspdf";
import type { BillOrderData } from "@/components/PaymentBillModal";

export interface InvoicePdfOptions {
  order: BillOrderData;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  gstin: string;
  formattedDate: string;
  formattedTime: string;
}

function formatInr(amount: number): string {
  return `Rs. ${Number(amount).toFixed(2)}`;
}

/**
 * Builds the branded A4 jsPDF document for the given order.
 */
export function buildInvoicePdfDoc({
  order,
  storeName,
  storeAddress,
  storePhone,
  gstin,
  formattedDate,
  formattedTime,
}: InvoicePdfOptions): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  // Brand palette (Indigo + Slate + Emerald)
  const indigoDark: [number, number, number] = [49, 46, 129]; // #312e81
  const indigoPrimary: [number, number, number] = [79, 70, 229]; // #4f46e5
  const indigoSoft: [number, number, number] = [238, 242, 255]; // #eef2ff
  const slate900: [number, number, number] = [15, 23, 42];
  const slate700: [number, number, number] = [51, 65, 85];
  const slate500: [number, number, number] = [100, 116, 139];
  const slate100: [number, number, number] = [248, 250, 252];
  const borderGray: [number, number, number] = [226, 232, 240];
  const emeraldDark: [number, number, number] = [5, 150, 105];
  const emeraldSoft: [number, number, number] = [209, 250, 229];

  // Top Accent Bar
  doc.setFillColor(...indigoPrimary);
  doc.rect(0, 0, pageWidth, 3.5, "F");

  // Store Info (Left)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const addressLines: string[] = storeAddress
    ? doc.splitTextToSize(storeAddress, contentWidth * 0.58).slice(0, 2)
    : [];
  const contactParts = [
    storePhone ? `Ph: ${storePhone}` : "",
    gstin ? `GSTIN: ${gstin}` : "",
  ].filter(Boolean);
  const contactLine = contactParts.join("   |   ");

  // Branded Header Banner
  const bannerTop = 3.5;
  const bannerHeight = addressLines.length > 1 ? 40 : 36;
  doc.setFillColor(...indigoDark);
  doc.rect(0, bannerTop, pageWidth, bannerHeight, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  doc.text(storeName.toUpperCase(), margin, bannerTop + 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(224, 231, 255);
  if (addressLines.length > 0) {
    doc.text(addressLines, margin, bannerTop + 21);
  }
  if (contactLine) {
    const contactY = bannerTop + 21 + (addressLines.length > 0 ? addressLines.length * 4.5 + 1.5 : 0);
    doc.text(contactLine, margin, contactY);
  }

  // Invoice Badge & Number (Right)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text("TAX INVOICE", pageWidth - margin, bannerTop + 13, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(199, 210, 254);
  doc.text(`# ${order.orderNumber}`, pageWidth - margin, bannerTop + 20.5, { align: "right" });
  doc.text(`${formattedDate}, ${formattedTime}`, pageWidth - margin, bannerTop + 27, {
    align: "right",
  });

  let y = bannerTop + bannerHeight + 10;

  // Two-Column Info Cards (Customer & Payment)
  const cardGap = 6;
  const cardWidth = (contentWidth - cardGap) / 2;
  const cardHeight = 27;

  // Left Card: Billed To
  doc.setFillColor(...slate100);
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, cardWidth, cardHeight, 2.5, 2.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...indigoPrimary);
  doc.text("BILLED TO", margin + 5, y + 6.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...slate900);
  const customerDisplay = order.customerName || "Walk-in Customer";
  doc.text(customerDisplay, margin + 5, y + 13.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...slate500);
  doc.text(
    order.customerPhone ? `Phone: ${order.customerPhone}` : "Counter / Walk-in Sale",
    margin + 5,
    y + 20
  );

  // Right Card: Payment & Order Details
  const rightCardX = margin + cardWidth + cardGap;
  doc.setFillColor(...slate100);
  doc.setDrawColor(...borderGray);
  doc.roundedRect(rightCardX, y, cardWidth, cardHeight, 2.5, 2.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...indigoPrimary);
  doc.text("PAYMENT & SUMMARY", rightCardX + 5, y + 6.5);

  // Payment Status Pill
  const pillText = `PAID • ${order.paymentMethod}`;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  const pillWidth = doc.getTextWidth(pillText) + 8;
  doc.setFillColor(...emeraldSoft);
  doc.roundedRect(rightCardX + 5, y + 9.5, pillWidth, 6, 1.5, 1.5, "F");
  doc.setTextColor(...emeraldDark);
  doc.text(pillText, rightCardX + 9, y + 13.7);

  const totalQty = order.items.reduce((sum, item) => sum + (item.quantity || 1), 0);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...slate500);
  doc.text(
    `Total Items: ${totalQty}   |   Invoice: ${order.orderNumber}`,
    rightCardX + 5,
    y + 21.5
  );

  y += cardHeight + 10;

  // Table Column Positions
  const colIdxX = margin + 4;
  const colItemX = margin + 12;
  const colQtyX = margin + contentWidth * 0.6;
  const colPriceX = margin + contentWidth * 0.78;
  const colTotalX = pageWidth - margin - 4;

  const drawTableHeader = () => {
    doc.setFillColor(...indigoSoft);
    doc.setDrawColor(...borderGray);
    doc.roundedRect(margin, y, contentWidth, 9, 1.5, 1.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...indigoDark);
    doc.text("#", colIdxX, y + 6);
    doc.text("ITEM DESCRIPTION", colItemX, y + 6);
    doc.text("QTY", colQtyX, y + 6, { align: "right" });
    doc.text("UNIT PRICE", colPriceX, y + 6, { align: "right" });
    doc.text("AMOUNT", colTotalX, y + 6, { align: "right" });
    y += 10.5;
  };

  drawTableHeader();

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 28) {
      doc.addPage();
      y = 16;
      drawTableHeader();
    }
  };

  // Item Rows with Zebra Striping
  order.items.forEach((item, index) => {
    const metaParts = [
      item.size ? `Size: ${item.size}` : "",
      item.color ? `Color: ${item.color}` : "",
      item.sku ? `SKU: ${item.sku}` : "",
    ].filter(Boolean);

    const titleLines = doc.splitTextToSize(item.productName, contentWidth * 0.44) as string[];
    const rowHeight = titleLines.length * 4.5 + (metaParts.length > 0 ? 4.5 : 0) + 5;

    ensureSpace(rowHeight + 2);

    if (index % 2 === 1) {
      doc.setFillColor(...slate100);
      doc.rect(margin, y - 1, contentWidth, rowHeight, "F");
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...slate500);
    doc.text(String(index + 1), colIdxX, y + 4);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...slate900);
    doc.text(titleLines, colItemX, y + 4);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...slate700);
    doc.text(String(item.quantity), colQtyX, y + 4, { align: "right" });
    doc.text(formatInr(item.price), colPriceX, y + 4, { align: "right" });

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...slate900);
    doc.text(formatInr(item.total), colTotalX, y + 4, { align: "right" });

    if (metaParts.length > 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...slate500);
      doc.text(metaParts.join("  •  "), colItemX, y + 4 + titleLines.length * 4.5);
    }

    y += rowHeight;
    doc.setDrawColor(...borderGray);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 1, pageWidth - margin, y - 1);
  });

  // Summary & Policy Section
  ensureSpace(52);
  y += 8;

  const summaryWidth = 76;
  const summaryX = pageWidth - margin - summaryWidth;
  const policyWidth = contentWidth - summaryWidth - 8;

  // Left Box: Thank You & Return Policy
  const policyTop = y;
  doc.setFillColor(...slate100);
  doc.setDrawColor(...borderGray);
  doc.roundedRect(margin, policyTop, policyWidth, 30, 2, 2, "FD");
  doc.setFillColor(...indigoPrimary);
  doc.rect(margin, policyTop, 2, 30, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...slate900);
  doc.text("Thank You for Shopping With Us!", margin + 6, policyTop + 8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...slate500);
  const policyLines = doc.splitTextToSize(
    "Goods once sold can be exchanged within 7 days with original bill and intact tags. Please retain this invoice for returns or exchanges.",
    policyWidth - 10
  ) as string[];
  doc.text(policyLines, margin + 6, policyTop + 14);

  // Right Box: Totals Breakdown
  const labelX = summaryX + 3;
  const valueX = pageWidth - margin - 3;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...slate700);
  doc.text("Subtotal", labelX, y + 5);
  doc.text(formatInr(order.subtotal), valueX, y + 5, { align: "right" });
  y += 7;

  if (order.discountAmount > 0) {
    const couponSuffix = order.couponCode ? ` (${order.couponCode})` : "";
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...emeraldDark);
    doc.text(`Discount${couponSuffix}`, labelX, y + 4);
    doc.text(`-${formatInr(order.discountAmount)}`, valueX, y + 4, { align: "right" });
    y += 7;
  }

  if (order.taxAmount > 0) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...slate700);
    doc.text(`GST / Tax (${order.taxRate || 0}%)`, labelX, y + 4);
    doc.text(formatInr(order.taxAmount), valueX, y + 4, { align: "right" });
    y += 7;
  }

  y += 2;

  // Highlighted Grand Total Pill
  doc.setFillColor(...indigoDark);
  doc.roundedRect(summaryX, y, summaryWidth, 11, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("Grand Total", summaryX + 4, y + 7.2);
  doc.text(formatInr(order.totalAmount), pageWidth - margin - 4, y + 7.2, {
    align: "right",
  });
  y += 15;

  if (order.paymentMethod === "CASH" && order.amountPaid && order.amountPaid > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...slate500);
    doc.text(
      `Cash Tendered: ${formatInr(order.amountPaid)}   |   Change: ${formatInr(
        order.changeReturned || 0
      )}`,
      pageWidth - margin,
      y,
      { align: "right" }
    );
  }

  // Page Footer
  const footerY = pageHeight - 12;
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.3);
  doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...slate500);
  doc.text(
    `${storeName}  •  Computer-generated invoice, no signature required`,
    pageWidth / 2,
    footerY,
    { align: "center" }
  );

  return doc;
}

/**
 * Generates and downloads a modern, branded A4 PDF invoice for the given order.
 * Returns the downloaded filename.
 */
export function downloadInvoicePdf(options: InvoicePdfOptions): string {
  const doc = buildInvoicePdfDoc(options);
  const fileName = `${options.order.orderNumber || "invoice"}.pdf`;
  doc.save(fileName);
  return fileName;
}

/**
 * Returns the invoice PDF as an ArrayBuffer for server-side HTTP responses.
 */
export function getInvoicePdfBuffer(options: InvoicePdfOptions): ArrayBuffer {
  const doc = buildInvoicePdfDoc(options);
  return doc.output("arraybuffer");
}
