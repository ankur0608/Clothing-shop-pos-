import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getInvoicePdfBuffer } from "@/lib/invoice-pdf";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await params;
    const decodedOrderNumber = decodeURIComponent(orderNumber || "").trim();

    if (!decodedOrderNumber) {
      return NextResponse.json({ error: "Order number is required" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: decodedOrderNumber },
      include: {
        items: true,
        shop: {
          select: {
            name: true,
            address: true,
            city: true,
            state: true,
            pincode: true,
            mobile: true,
            gstin: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const shopAddressParts = [
      order.shop?.address,
      order.shop?.city,
      order.shop?.state,
      order.shop?.pincode,
    ].filter(Boolean);

    const createdAtDate = new Date(order.createdAt);
    const formattedDate = createdAtDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const formattedTime = createdAtDate.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    const pdfBuffer = getInvoicePdfBuffer({
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName || "Walk-in Customer",
        customerPhone: order.customerPhone,
        subtotal: Number(order.subtotal || 0),
        discountAmount: Number(order.discountAmount || 0),
        couponCode: order.couponCode,
        taxRate: Number(order.taxRate || 0),
        taxAmount: Number(order.taxAmount || 0),
        totalAmount: Number(order.totalAmount || 0),
        paymentMethod: order.paymentMethod,
        amountPaid: Number(order.amountPaid || 0),
        changeReturned: Number(order.changeReturned || 0),
        createdAt: order.createdAt.toISOString(),
        items: order.items.map((item) => ({
          id: item.id,
          productName: item.productName,
          sku: item.sku,
          size: item.size,
          color: item.color,
          price: Number(item.price || 0),
          quantity: Number(item.quantity || 1),
          total: Number(item.total || 0),
        })),
      },
      storeName: order.shop?.name || "Clothing Shop POS",
      storeAddress: shopAddressParts.join(", "),
      storePhone: order.shop?.mobile || "",
      gstin: order.shop?.gstin || "",
      formattedDate,
      formattedTime,
    });

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${order.orderNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Public Invoice PDF Error:", error);
    return NextResponse.json(
      { error: "Unable to generate invoice PDF" },
      { status: 500 }
    );
  }
}
