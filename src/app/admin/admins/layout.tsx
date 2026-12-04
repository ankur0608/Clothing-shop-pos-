import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getDefaultRouteForAdmin } from "@/lib/rbac";

export default async function SuperAdminOnlyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/login");
  }

  if (session.admin.role !== "SUPER_ADMIN") {
    redirect(getDefaultRouteForAdmin(session.admin));
  }

  return <>{children}</>;
}
