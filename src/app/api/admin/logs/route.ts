import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      admin,
      logs,
      totalLogsCount,
    });
  } catch (error: any) {
    console.error("Get Admin Logs Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch admin logs" },
      { status: 500 }
    );
  }
}
