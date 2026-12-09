import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, resolveShopScope } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedShopId = searchParams.get("shopId");
    const { isSuperAdmin, shopFilter } = resolveShopScope(
      session,
      requestedShopId
    );

    if (isSuperAdmin) {
      const logWhere = shopFilter.shopId
        ? { admin: { shopId: shopFilter.shopId } }
        : {};

      const [admin, logs, totalLogsCount] = await Promise.all([
        prisma.admin.findUnique({
          where: { id: session.admin.id },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isOnline: true,
            isActive: true,
            lastLoginAt: true,
            lastLogoutAt: true,
            createdAt: true,
          },
        }),
        prisma.adminLoginLog.findMany({
          where: logWhere,
          orderBy: { loginAt: "desc" },
          take: 150,
          include: {
            admin: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                shop: { select: { id: true, name: true } },
              },
            },
          },
        }),
        prisma.adminLoginLog.count({
          where: logWhere,
        }),
      ]);

      if (!admin) {
        return NextResponse.json({ error: "Admin not found" }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        isSuperAdmin: true,
        admin,
        logs,
        totalLogsCount,
      });
    }

    const [admin, logs, totalLogsCount] = await Promise.all([
      prisma.admin.findUnique({
        where: { id: session.admin.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isOnline: true,
          isActive: true,
          lastLoginAt: true,
          lastLogoutAt: true,
          createdAt: true,
        },
      }),
      prisma.adminLoginLog.findMany({
        where: { adminId: session.admin.id },
        orderBy: { loginAt: "desc" },
        take: 100,
      }),
      prisma.adminLoginLog.count({
        where: { adminId: session.admin.id },
      }),
    ]);

    if (!admin) {
      return NextResponse.json({ error: "Admin not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      isSuperAdmin: false,
      admin,
      logs,
      totalLogsCount,
    });
  } catch (error: unknown) {
    console.error("Get Admin Logs Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to fetch admin logs";
    return NextResponse.json(
      { error: msg },
      { status: 500 }
    );
  }
}
