import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.admin.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Only Super Admin can manage team members." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const requestedShopId = searchParams.get("shopId")?.trim();
    const adminWhere =
      requestedShopId && requestedShopId !== "all"
        ? { shopId: requestedShopId }
        : undefined;

    const [admins, shops] = await Promise.all([
      prisma.admin.findMany({
        where: adminWhere,
        orderBy: [{ approvalStatus: "asc" }, { createdAt: "desc" }],
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          role: true,
          approvalStatus: true,
          approvedAt: true,
          rejectionReason: true,
          shopId: true,
          shop: {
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
            },
          },
          isOnline: true,
          isActive: true,
          lastLoginAt: true,
          lastLogoutAt: true,
          createdAt: true,
        },
      }),
      prisma.shop.findMany({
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
          _count: {
            select: {
              orders: true,
              products: true,
              returns: true,
              admins: true,
            },
          },
        },
      }),
    ]);

    const activeShop =
      requestedShopId && requestedShopId !== "all"
        ? shops.find((s) => s.id === requestedShopId) || null
        : session.admin.shop || null;

    return NextResponse.json({
      success: true,
      admins,
      shops,
      shop: activeShop,
    });
  } catch (error: unknown) {
    console.error("List Admins Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to fetch admins";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.admin.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Only Super Admin can create Sub-Admins." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, email, mobile, password, role, shopId: bodyShopId } = body;

    if (!name?.trim() || !email?.trim() || !mobile?.trim() || !password) {
      return NextResponse.json(
        { error: "Name, email, mobile number, and password are required." },
        { status: 400 }
      );
    }

    const assignedRole =
      role === "ADMIN" || role === "SUB_ADMIN" ? role : "SUB_ADMIN";

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await prisma.admin.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An admin with this email already exists." },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(String(password));

    const subAdmin = await prisma.admin.create({
      data: {
        name: String(name).trim(),
        email: cleanEmail,
        mobile: String(mobile).trim(),
        password: hashedPassword,
        role: assignedRole,
        approvalStatus: "APPROVED",
        approvedAt: new Date(),
        approvedById: session.admin.id,
        shopId:
          typeof bodyShopId === "string" &&
          bodyShopId.trim() &&
          bodyShopId.trim() !== "all"
            ? bodyShopId.trim()
            : session.admin.shopId,
        createdById: session.admin.id,
        isActive: true,
        isOnline: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
        approvalStatus: true,
        approvedAt: true,
        isOnline: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Sub-Admin created successfully",
        admin: subAdmin,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Create Sub-Admin Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to create Sub-Admin";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
