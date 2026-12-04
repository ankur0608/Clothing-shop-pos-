import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [ordersCount, returnsCount] = await Promise.all([
      prisma.order.count({ where: { adminId: session.admin.id } }),
      prisma.return.count({ where: { adminId: session.admin.id } }),
    ]);

    return NextResponse.json({
      success: true,
      admin: session.admin,
      stats: {
        ordersCount,
        returnsCount,
      },
    });
  } catch (error: unknown) {
    console.error("Get Profile Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to load profile";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { name, email, mobile, currentPassword, newPassword } = body;

    const updateData: {
      name?: string;
      email?: string;
      mobile?: string | null;
      password?: string;
    } = {};

    if (typeof name === "string") {
      if (!name.trim()) {
        return NextResponse.json({ error: "Name cannot be empty." }, { status: 400 });
      }
      updateData.name = name.trim();
    }

    if (typeof email === "string") {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
      }
      if (normalizedEmail !== session.admin.email.toLowerCase()) {
        const existing = await prisma.admin.findUnique({
          where: { email: normalizedEmail },
          select: { id: true },
        });
        if (existing && existing.id !== session.admin.id) {
          return NextResponse.json(
            { error: "This email address is already in use by another account." },
            { status: 409 }
          );
        }
      }
      updateData.email = normalizedEmail;
    }

    if (typeof mobile === "string") {
      updateData.mobile = mobile.trim() || null;
    }

    // Handle password change if requested
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password." },
          { status: 400 }
        );
      }
      if (String(newPassword).length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters long." },
          { status: 400 }
        );
      }

      const currentAdmin = await prisma.admin.findUnique({
        where: { id: session.admin.id },
        select: { password: true },
      });

      if (!currentAdmin) {
        return NextResponse.json({ error: "Admin not found" }, { status: 404 });
      }

      const isValid = await verifyPassword(String(currentPassword), currentAdmin.password);
      if (!isValid) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }

      updateData.password = await hashPassword(String(newPassword));
    }

    const updated = await prisma.admin.update({
      where: { id: session.admin.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        role: true,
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
            currency: true,
          },
        },
        isOnline: true,
        isActive: true,
        lastLoginAt: true,
        lastLogoutAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: newPassword
        ? "Profile and password updated successfully."
        : "Profile updated successfully.",
      admin: updated,
    });
  } catch (error: unknown) {
    console.error("Update Profile Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to update profile";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
