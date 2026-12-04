import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, signAdminToken, COOKIE_NAME } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      name,
      email,
      mobile,
      password,
      shopName,
      shopMobile,
      shopEmail,
      address,
      city,
      state,
      pincode,
      gstin,
    } = body;

    if (!name?.trim() || !email?.trim() || !mobile?.trim() || !password) {
      return NextResponse.json(
        { error: "Owner name, email, mobile number, and password are required." },
        { status: 400 }
      );
    }

    if (!shopName?.trim() || !address?.trim() || !city?.trim() || !state?.trim() || !pincode?.trim()) {
      return NextResponse.json(
        { error: "Shop name, address, city, state, and pincode are required." },
        { status: 400 }
      );
    }

    if (String(password).length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existingAdmin = await prisma.admin.findUnique({
      where: { email: cleanEmail },
      select: { id: true },
    });

    if (existingAdmin) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    const hashedPassword = await hashPassword(String(password));
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || "Unknown browser";
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          name: String(shopName).trim(),
          address: String(address).trim(),
          city: String(city).trim(),
          state: String(state).trim(),
          pincode: String(pincode).trim(),
          mobile: String(shopMobile || mobile).trim(),
          email: shopEmail ? String(shopEmail).trim().toLowerCase() : cleanEmail,
          gstin: gstin ? String(gstin).trim().toUpperCase() : null,
        },
      });

      const admin = await tx.admin.create({
        data: {
          name: String(name).trim(),
          email: cleanEmail,
          mobile: String(mobile).trim(),
          password: hashedPassword,
          role: "ADMIN",
          approvalStatus: "PENDING",
          shopId: shop.id,
          isOnline: true,
          isActive: true,
          lastLoginAt: now,
        },
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          role: true,
          approvalStatus: true,
          shopId: true,
          isOnline: true,
          lastLoginAt: true,
        },
      });

      const log = await tx.adminLoginLog.create({
        data: {
          adminId: admin.id,
          loginAt: now,
          ipAddress: ip,
          userAgent: userAgent.slice(0, 255),
          status: "ACTIVE",
        },
      });

      return { shop, admin, log };
    });

    const token = await signAdminToken({
      adminId: result.admin.id,
      email: result.admin.email,
      role: result.admin.role,
      logId: result.log.id,
    });

    const response = NextResponse.json(
      {
        success: true,
        message: "Shop & Admin registered! Waiting for Super Admin approval.",
        admin: result.admin,
        shop: result.shop,
      },
      { status: 201 }
    );

    response.cookies.set({
      name: COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
    });

    return response;
  } catch (error: unknown) {
    console.error("Register API Error:", error);
    const msg = error instanceof Error ? error.message : "Internal server error during registration";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
