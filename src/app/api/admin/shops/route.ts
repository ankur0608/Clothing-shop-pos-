import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.admin.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Only Super Admin can list all shops." },
        { status: 403 }
      );
    }

    const shops = await prisma.shop.findMany({
      orderBy: [{ name: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
        mobile: true,
        email: true,
        gstin: true,
        currency: true,
        createdAt: true,
        _count: {
          select: {
            orders: true,
            products: true,
            returns: true,
            coupons: true,
            admins: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      shops,
    });
  } catch (error: unknown) {
    console.error("List Shops Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to load shops";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
