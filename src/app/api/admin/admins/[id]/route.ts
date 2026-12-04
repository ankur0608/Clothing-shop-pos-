import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.admin.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Only Super Admin can update team members." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const target = await prisma.admin.findUnique({ where: { id } });

    if (!target) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    const body = await req.json();
    const {
      name,
      mobile,
      isActive,
      password,
      approvalStatus,
      rejectionReason,
      role,
    } = body;

    if (id === session.admin.id && isActive === false) {
      return NextResponse.json(
        { error: "You cannot disable your own Super Admin account." },
        { status: 400 }
      );
    }

    const updateData: {
      name?: string;
      mobile?: string;
      isActive?: boolean;
      password?: string;
      approvalStatus?: string;
      approvedAt?: Date | null;
      approvedById?: string | null;
      rejectionReason?: string | null;
      role?: string;
    } = {};

    if (typeof name === "string" && name.trim()) {
      updateData.name = name.trim();
    }
    if (typeof mobile === "string") {
      updateData.mobile = mobile.trim();
    }
    if (typeof isActive === "boolean") {
      updateData.isActive = isActive;
    }
    if (
      typeof role === "string" &&
      (role === "ADMIN" || role === "SUB_ADMIN") &&
      target.role !== "SUPER_ADMIN"
    ) {
      updateData.role = role;
    }
    if (
      typeof approvalStatus === "string" &&
      ["PENDING", "APPROVED", "REJECTED"].includes(approvalStatus)
    ) {
      if (target.role === "SUPER_ADMIN" && approvalStatus !== "APPROVED") {
        return NextResponse.json(
          { error: "Cannot revoke approval of a Super Admin account." },
          { status: 400 }
        );
      }
      updateData.approvalStatus = approvalStatus;
      if (approvalStatus === "APPROVED") {
        updateData.approvedAt = new Date();
        updateData.approvedById = session.admin.id;
        updateData.rejectionReason = null;
      } else if (approvalStatus === "REJECTED") {
        updateData.approvedAt = null;
        updateData.approvedById = session.admin.id;
        updateData.rejectionReason =
          typeof rejectionReason === "string" && rejectionReason.trim()
            ? rejectionReason.trim()
            : null;
      } else {
        updateData.approvedAt = null;
        updateData.approvedById = null;
        updateData.rejectionReason = null;
      }
    }
    if (typeof password === "string" && password.length > 0) {
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters long." },
          { status: 400 }
        );
      }
      updateData.password = await hashPassword(password);
    }

    const updated = await prisma.admin.update({
      where: { id },
      data: updateData,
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
            city: true,
            state: true,
            mobile: true,
            gstin: true,
          },
        },
        isOnline: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Admin updated successfully",
      admin: updated,
    });
  } catch (error: unknown) {
    console.error("Update Admin Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to update admin";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.admin.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Only Super Admin can remove Sub-Admins." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (id === session.admin.id) {
      return NextResponse.json(
        { error: "You cannot delete your own Super Admin account." },
        { status: 400 }
      );
    }

    const target = await prisma.admin.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    if (target.role === "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Cannot delete a Super Admin account." },
        { status: 400 }
      );
    }

    await prisma.admin.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: "Sub-Admin removed successfully",
    });
  } catch (error: unknown) {
    console.error("Delete Admin Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to delete admin";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
