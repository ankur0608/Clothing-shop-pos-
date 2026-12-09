export type AdminRole = "SUPER_ADMIN" | "ADMIN" | "SUB_ADMIN";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface RoleCheckAdmin {
  role: string;
  approvalStatus?: string | null;
}

export function isShopApproved(admin: RoleCheckAdmin): boolean {
  if (admin.role === "SUPER_ADMIN") return true;
  return admin.approvalStatus === "APPROVED";
}

export function getRoleDisplayName(role: string): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "Super Admin";
    case "ADMIN":
      return "Shop Admin";
    case "SUB_ADMIN":
      return "Sub-Admin";
    default:
      return role;
  }
}

export function getDefaultRouteForAdmin(admin: RoleCheckAdmin): string {
  if (admin.role === "SUPER_ADMIN") {
    return "/admin/admins";
  }
  if (!isShopApproved(admin)) {
    return "/admin/pending-approval";
  }
  if (admin.role === "SUB_ADMIN") {
    return "/admin/pos";
  }
  return "/admin/dashboard";
}

interface RouteRule {
  prefix: string;
  check: (admin: RoleCheckAdmin) => boolean;
}

const ROUTE_RULES: RouteRule[] = [
  {
    prefix: "/admin/pending-approval",
    check: (admin) => admin.role !== "SUPER_ADMIN" && !isShopApproved(admin),
  },
  {
    prefix: "/admin/profile",
    check: () => true,
  },
  {
    prefix: "/admin/admins",
    check: (admin) => admin.role === "SUPER_ADMIN",
  },
  {
    prefix: "/admin/dashboard",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      (admin.role === "ADMIN" && isShopApproved(admin)),
  },
  {
    prefix: "/admin/logs",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      (admin.role === "ADMIN" && isShopApproved(admin)),
  },
  {
    prefix: "/admin/products",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      (admin.role === "ADMIN" && isShopApproved(admin)),
  },
  {
    prefix: "/admin/barcodes",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      (admin.role === "ADMIN" && isShopApproved(admin)),
  },
  {
    prefix: "/admin/coupons",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      (admin.role === "ADMIN" && isShopApproved(admin)),
  },
  {
    prefix: "/admin/pos",
    check: (admin) =>
      (admin.role === "ADMIN" || admin.role === "SUB_ADMIN") &&
      isShopApproved(admin),
  },
  {
    prefix: "/admin/orders",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      ((admin.role === "ADMIN" || admin.role === "SUB_ADMIN") &&
        isShopApproved(admin)),
  },
  {
    prefix: "/admin/customers",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      ((admin.role === "ADMIN" || admin.role === "SUB_ADMIN") &&
        isShopApproved(admin)),
  },
  {
    prefix: "/admin/returns",
    check: (admin) =>
      admin.role === "SUPER_ADMIN" ||
      ((admin.role === "ADMIN" || admin.role === "SUB_ADMIN") &&
        isShopApproved(admin)),
  },
];

export function canAccessAdminRoute(
  admin: RoleCheckAdmin,
  pathname: string
): boolean {
  if (pathname === "/admin" || pathname === "/admin/") {
    return false;
  }

  const matched = ROUTE_RULES.find(
    (rule) =>
      pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)
  );

  if (!matched) {
    // Unknown admin sub-route: only approved ADMIN or SUPER_ADMIN
    return admin.role === "SUPER_ADMIN" || isShopApproved(admin);
  }

  return matched.check(admin);
}
