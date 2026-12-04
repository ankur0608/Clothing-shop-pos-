import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getDefaultRouteForAdmin } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAdminSession();

  if (session) {
    redirect(getDefaultRouteForAdmin(session.admin));
  }

  redirect("/login");
}
