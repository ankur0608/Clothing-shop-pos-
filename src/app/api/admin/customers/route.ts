import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApprovedShopSession, resolveShopScope } from "@/lib/auth";

export const dynamic = "force-dynamic";

const WALK_IN_NAMES = new Set([
  "walk-in customer",
  "walk-in",
  "walkin",
  "walkin customer",
]);

function hasValidCustomerNameAndPhone(
  name?: string | null,
  phone?: string | null
): boolean {
  const trimmedName = (name || "").trim();
  const trimmedPhone = (phone || "").trim();
  if (!trimmedName || !trimmedPhone) return false;
  if (WALK_IN_NAMES.has(trimmedName.toLowerCase())) return false;
  return true;
}

export async function GET(req: NextRequest) {
  try {
    const { session, errorResponse } = await requireApprovedShopSession();
    if (errorResponse || !session) {
      return errorResponse!;
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim().toLowerCase() || "";
    const paymentMethod = searchParams.get("paymentMethod") || "";
    const dateRange = searchParams.get("dateRange") || "all"; // all, today, week, month
    const requestedShopId = searchParams.get("shopId");

    const { isSuperAdmin, shopFilter, errorResponse: scopeError } =
      resolveShopScope(session, requestedShopId);
    if (scopeError) {
      return scopeError;
    }

    // Build where clause: strictly require both customerName and customerPhone
    const where: any = {
      ...shopFilter,
      AND: [
        { customerName: { not: null } },
        { customerName: { not: "" } },
        { customerPhone: { not: null } },
        { customerPhone: { not: "" } },
      ],
    };

    if (paymentMethod) {
      where.paymentMethod = paymentMethod;
    }

    if (dateRange !== "all") {
      const now = new Date();
      if (dateRange === "today") {
        const startOfDay = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate()
        );
        where.createdAt = { gte: startOfDay };
      } else if (dateRange === "week") {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        where.createdAt = { gte: weekAgo };
      } else if (dateRange === "month") {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        where.createdAt = { gte: monthAgo };
      }
    }

    let allDbOrders: any[] = [];
    try {
      allDbOrders = await (prisma as any).order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          items: true,
          admin: {
            select: { name: true, email: true },
          },
          shop: {
            select: {
              id: true,
              name: true,
              address: true,
              city: true,
              state: true,
              pincode: true,
              mobile: true,
              gstin: true,
            },
          },
          returns: true,
        },
      });
    } catch (dbErr: any) {
      console.warn("Error querying orders for customers API:", dbErr.message);
      return NextResponse.json({
        success: true,
        isSuperAdmin,
        customers: [],
        allOrders: [],
        stats: {
          totalCustomers: 0,
          totalNamedCustomers: 0,
          totalOrders: 0,
          totalRevenue: 0,
          totalRefunded: 0,
          repeatCustomers: 0,
          avgOrderValue: 0,
        },
      });
    }

    // Strictly keep only orders that have BOTH a real customer user name and a mobile number (no walk-in users)
    const validCustomerOrders = allDbOrders.filter((order: any) =>
      hasValidCustomerNameAndPhone(order.customerName, order.customerPhone)
    );

    // Format orders
    const formattedOrders = validCustomerOrders.map((order: any) => {
      const totalAmount = Number(order.totalAmount || 0);
      const returnsList = order.returns || [];
      const returnedAmount = returnsList.reduce(
        (sum: number, r: any) => sum + Number(r.refundAmount || 0),
        0
      );
      const netAmount = Math.max(0, totalAmount - returnedAmount);

      return {
        id: order.id,
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        customerName: order.customerName.trim(),
        customerPhone: order.customerPhone.trim(),
        subtotal: Number(order.subtotal || 0),
        discountAmount: Number(order.discountAmount || 0),
        couponCode: order.couponCode,
        taxRate: Number(order.taxRate || 0),
        taxAmount: Number(order.taxAmount || 0),
        totalAmount,
        returnedAmount,
        netAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus || "PAID",
        amountPaid: Number(order.amountPaid || order.totalAmount || 0),
        changeReturned: Number(order.changeReturned || 0),
        notes: order.notes,
        adminName: order.admin?.name || "Cashier",
        adminEmail: order.admin?.email,
        shopId: order.shopId || null,
        shop: order.shop || null,
        shopName: order.shop?.name || null,
        itemsCount: (order.items || []).reduce(
          (sum: number, it: any) => sum + (Number(it.quantity) || 1),
          0
        ),
        items: (order.items || []).map((it: any) => ({
          id: it.id,
          productId: it.productId,
          productName: it.productName,
          sku: it.sku,
          barcode: it.barcode,
          size: it.size,
          color: it.color,
          price: Number(it.price || 0),
          quantity: Number(it.quantity || 1),
          total: Number(it.total || 0),
        })),
        returns: returnsList,
      };
    });

    // Group orders by Customer phone number
    const customerMap = new Map<string, any>();

    for (const order of formattedOrders) {
      const groupKey = `phone:${order.customerPhone}`;

      if (!customerMap.has(groupKey)) {
        customerMap.set(groupKey, {
          id: groupKey,
          name: order.customerName,
          phone: order.customerPhone,
          isWalkIn: false,
          shopNames: [] as string[],
          totalOrders: 0,
          totalSpent: 0,
          totalRefunded: 0,
          totalReturnsCount: 0,
          firstOrderDate: order.createdAt,
          lastOrderDate: order.createdAt,
          paymentBreakdown: { CASH: 0, UPI: 0, CARD: 0, OTHER: 0 },
          orders: [],
        });
      }

      const cust = customerMap.get(groupKey)!;
      if (order.shopName && !cust.shopNames.includes(order.shopName)) {
        cust.shopNames.push(order.shopName);
      }

      cust.totalOrders += 1;
      cust.totalSpent += order.netAmount;
      cust.totalRefunded += order.returnedAmount;
      cust.totalReturnsCount += (order.returns || []).length;
      if (new Date(order.createdAt) > new Date(cust.lastOrderDate)) {
        cust.lastOrderDate = order.createdAt;
        // Keep most recent recorded name if customer updated spelling
        cust.name = order.customerName;
      }
      if (new Date(order.createdAt) < new Date(cust.firstOrderDate)) {
        cust.firstOrderDate = order.createdAt;
      }

      const method = order.paymentMethod as keyof typeof cust.paymentBreakdown;
      if (cust.paymentBreakdown[method] !== undefined) {
        cust.paymentBreakdown[method] += 1;
      } else {
        cust.paymentBreakdown.OTHER = (cust.paymentBreakdown.OTHER || 0) + 1;
      }

      cust.orders.push(order);
    }

    let customerList = Array.from(customerMap.values());

    // Sort customer list: most recent order first
    customerList.sort(
      (a, b) =>
        new Date(b.lastOrderDate).getTime() -
        new Date(a.lastOrderDate).getTime()
    );

    // Filter by search query
    if (search) {
      customerList = customerList.filter((c) => {
        const matchesName = c.name?.toLowerCase().includes(search);
        const matchesPhone = c.phone?.toLowerCase().includes(search);
        const matchesShop = c.shopNames?.some((s: string) =>
          s.toLowerCase().includes(search)
        );
        const matchesOrder = c.orders.some(
          (o: any) =>
            o.orderNumber.toLowerCase().includes(search) ||
            o.items.some(
              (it: any) =>
                it.productName.toLowerCase().includes(search) ||
                it.sku.toLowerCase().includes(search)
            )
        );
        return matchesName || matchesPhone || matchesShop || matchesOrder;
      });
    }

    // Filter allOrders if search is active
    let filteredOrders = formattedOrders;
    if (search) {
      filteredOrders = formattedOrders.filter((o: any) => {
        return (
          o.orderNumber.toLowerCase().includes(search) ||
          o.customerName.toLowerCase().includes(search) ||
          o.customerPhone.toLowerCase().includes(search) ||
          (o.shopName && o.shopName.toLowerCase().includes(search)) ||
          o.items.some(
            (it: any) =>
              it.productName.toLowerCase().includes(search) ||
              it.sku.toLowerCase().includes(search)
          )
        );
      });
    }

    // Calculate stats strictly across filtered customer orders
    const totalRevenue = filteredOrders.reduce(
      (sum: number, o: any) => sum + o.netAmount,
      0
    );
    const totalRefunded = filteredOrders.reduce(
      (sum: number, o: any) => sum + o.returnedAmount,
      0
    );
    const totalOrders = filteredOrders.length;
    const repeatCustomers = customerList.filter((c) => c.totalOrders > 1);

    const stats = {
      totalCustomers: customerList.length,
      totalNamedCustomers: customerList.length,
      totalOrders,
      totalRevenue,
      totalRefunded,
      repeatCustomers: repeatCustomers.length,
      avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
    };

    return NextResponse.json({
      success: true,
      isSuperAdmin,
      customers: customerList,
      allOrders: filteredOrders,
      stats,
    });
  } catch (error: any) {
    console.error("Customers API error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch customers and order data" },
      { status: 500 }
    );
  }
}
