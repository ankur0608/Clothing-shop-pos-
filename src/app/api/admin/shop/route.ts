import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedShopId = searchParams.get("shopId")?.trim();

    if (
      session.admin.role === "SUPER_ADMIN" &&
      requestedShopId &&
      requestedShopId !== "all"
    ) {
      const targetShop = await prisma.shop.findUnique({
        where: { id: requestedShopId },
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
        },
      });
      return NextResponse.json({
        success: true,
        shop: targetShop || null,
      });
    }

    return NextResponse.json({
      success: true,
      shop: session.admin.shop || null,
    });
  } catch (error: unknown) {
    console.error("Get Shop Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to load shop profile";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.admin.role !== "SUPER_ADMIN" && session.admin.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only Super Admin or Shop Admin can update shop details." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, address, city, state, pincode, mobile, email, gstin, currency } = body;

    if (!name?.trim() || !address?.trim() || !mobile?.trim()) {
      return NextResponse.json(
        { error: "Shop name, address, and mobile number are required." },
        { status: 400 }
      );
    }

    const shopData = {
      name: String(name).trim(),
      address: String(address).trim(),
      city: city ? String(city).trim() : null,
      state: state ? String(state).trim() : null,
      pincode: pincode ? String(pincode).trim() : null,
      mobile: String(mobile).trim(),
      email: email ? String(email).trim().toLowerCase() : null,
      gstin: gstin ? String(gstin).trim().toUpperCase() : null,
      ...(typeof currency === "string" && currency.trim()
        ? { currency: currency.trim().toUpperCase() }
        : {}),
    };

    const targetShopId =
      session.admin.role === "SUPER_ADMIN" &&
      typeof body.shopId === "string" &&
      body.shopId.trim() &&
      body.shopId.trim() !== "all"
        ? body.shopId.trim()
        : session.admin.shopId;

    let shop;
    if (targetShopId) {
      shop = await prisma.shop.update({
        where: { id: targetShopId },
        data: shopData,
      });
    } else {
      shop = await prisma.shop.create({
        data: shopData,
      });
      await prisma.admin.update({
        where: { id: session.admin.id },
        data: { shopId: shop.id },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Shop details updated successfully",
      shop,
    });
  } catch (error: unknown) {
    console.error("Update Shop Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to update shop details";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
