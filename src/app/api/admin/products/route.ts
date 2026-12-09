import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApprovedShopSession, resolveShopScope } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const { session, errorResponse } = await requireApprovedShopSession();
    if (errorResponse || !session) {
      return errorResponse!;
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const size = searchParams.get("size") || "";
    const color = searchParams.get("color") || "";
    const requestedShopId = searchParams.get("shopId");

    const { isSuperAdmin, shopFilter, errorResponse: scopeError } =
      resolveShopScope(session, requestedShopId, { requireShopForTenant: true });
    if (scopeError) {
      return scopeError;
    }

    const where: any = { ...shopFilter };
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
        { barcode: { contains: search, mode: "insensitive" } },
        { variants: { some: { sku: { contains: search, mode: "insensitive" } } } },
      ];
    }
    if (category) {
      where.category = category;
    }
    if (size) {
      where.OR = [
        ...(where.OR || []),
        { size: { contains: size, mode: "insensitive" } },
        { variants: { some: { size: { equals: size, mode: "insensitive" } } } },
      ];
    }
    if (color) {
      where.OR = [
        ...(where.OR || []),
        { color: { contains: color, mode: "insensitive" } },
        { variants: { some: { color: { contains: color, mode: "insensitive" } } } },
      ];
    }

    if (!prisma?.product) {
      console.warn("Prisma Product model not initialized. Returning fallback empty array.");
      return NextResponse.json({
        success: true,
        products: [],
        pagination: {
          page: 1,
          limit: 20,
          totalCount: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
        fallback: true,
      });
    }

    const hasPagination = searchParams.has("page") || searchParams.has("limit");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, parseInt(searchParams.get("limit") || "20", 10));
    const skip = (page - 1) * limit;

    const [totalCount, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        ...(hasPagination ? { skip, take: limit } : {}),
        include: {
          variants: {
            orderBy: [{ color: "asc" }, { size: "asc" }],
          },
          shop: {
            select: { id: true, name: true },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const effectiveLimit = hasPagination ? limit : totalCount || 1;
    const totalPages = Math.ceil(totalCount / effectiveLimit) || 1;

    return NextResponse.json({
      success: true,
      isSuperAdmin,
      products: products || [],
      pagination: {
        page,
        limit: effectiveLimit,
        totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error: any) {
    console.error("Fetch Products Error:", error);
    // Return empty fallback array so admin dashboard can render "no products" state cleanly instead of breaking
    return NextResponse.json({
      success: true,
      products: [],
      fallback: true,
      warning: error?.message || "Failed to fetch products",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { session, errorResponse } = await requireApprovedShopSession();
    if (errorResponse || !session) {
      return errorResponse!;
    }
    const body = await req.json();
    const {
      name,
      sku,
      barcode,
      category,
      price,
      costPrice,
      size,
      color,
      stock,
      isActive,
      variants,
      shopId: bodyShopId,
    } = body;

    const shopId =
      session.admin.role === "SUPER_ADMIN"
        ? (typeof bodyShopId === "string" && bodyShopId.trim() && bodyShopId.trim() !== "all"
            ? bodyShopId.trim()
            : session.admin.shopId)
        : session.admin.shopId;

    if (!shopId) {
      return NextResponse.json(
        {
          error:
            session.admin.role === "SUPER_ADMIN"
              ? "Please select a specific shop before adding a product."
              : "No shop assigned to your account.",
        },
        { status: 400 }
      );
    }

    if (!name || !sku) {
      return NextResponse.json(
        { error: "Product name and SKU are required" },
        { status: 400 }
      );
    }

    const cleanSku = sku.trim().toUpperCase();

    // Check duplicate SKU within this shop
    const existing = await prisma.product.findFirst({
      where: { shopId, sku: cleanSku },
    });
    if (existing) {
      return NextResponse.json(
        { error: `SKU '${cleanSku}' already exists` },
        { status: 400 }
      );
    }

    const hasVariants = Array.isArray(variants) && variants.length > 0;

    // Normalize size & color
    let finalSizes = Array.isArray(size)
      ? size.join(", ")
      : typeof size === "string"
      ? size.trim()
      : null;

    let finalColors = Array.isArray(color)
      ? color.join(", ")
      : typeof color === "string"
      ? color.trim()
      : null;

    let totalStock = parseInt(stock, 10) || 0;
    let basePrice = Number(price) || 0;
    let baseCost = Number(costPrice) || 0;

    let variantData: any[] = [];
    if (hasVariants) {
      const distinctSizes = Array.from(new Set(variants.map((v: any) => v.size?.trim()).filter(Boolean)));
      const distinctColors = Array.from(new Set(variants.map((v: any) => v.color?.trim()).filter(Boolean)));
      if (distinctSizes.length > 0) finalSizes = distinctSizes.join(", ");
      if (distinctColors.length > 0) finalColors = distinctColors.join(", ");

      totalStock = variants.reduce((sum: number, v: any) => sum + (parseInt(v.stock, 10) || 0), 0);
      const prices = variants.map((v: any) => Number(v.price)).filter((p: number) => !isNaN(p) && p > 0);
      if (prices.length > 0) {
        basePrice = Math.min(...prices);
      }

      variantData = variants.map((v: any, index: number) => {
        const vSize = v.size?.trim() || "M";
        const vColor = v.color?.trim() || "Standard";
        const vSku = v.sku?.trim().toUpperCase() || `${cleanSku}-${vColor.replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase()}-${vSize}-${index + 1}`;
        return {
          sku: vSku,
          barcode: v.barcode?.trim() || null,
          size: vSize,
          color: vColor,
          price: Number(v.price) || basePrice,
          costPrice: Number(v.costPrice) || baseCost,
          stock: parseInt(v.stock, 10) || 0,
          isActive: v.isActive !== undefined ? Boolean(v.isActive) : true,
        };
      });
    }

    const product = await prisma.product.create({
      data: {
        shopId,
        name: name.trim(),
        sku: cleanSku,
        barcode: barcode?.trim() || null,
        category: category?.trim() || "General",
        price: basePrice,
        costPrice: baseCost,
        size: finalSizes,
        color: finalColors,
        stock: totalStock,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
        ...(hasVariants
          ? {
              variants: {
                create: variantData,
              },
            }
          : {}),
      },
      include: {
        variants: {
          orderBy: [{ color: "asc" }, { size: "asc" }],
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error: any) {
    console.error("Create Product Error:", error);
    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "A product or variant with this SKU already exists." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Unable to save product. Please check your details and try again." },
      { status: 500 }
    );
  }
}
