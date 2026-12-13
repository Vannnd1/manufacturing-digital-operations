import db from "../db";

export class ProductService {
  static async createProduct(data: { sku: string; name: string; unit: string }, userId: string) {
    const existing = await db("products").where({ sku: data.sku }).first();
    if (existing) throw new Error("SKU_EXISTS");

    const [product] = await db("products").insert(data).returning("*");

    await db("audit_logs").insert({
      user_id: userId, action_type: "CREATE_PRODUCT", entity_name: "PRODUCT", entity_id: product.id,
      description: `Created product ${product.sku}`,
    });

    return product;
  }

  static async getProducts() {
    return await db("products").select("*").orderBy("name", "asc");
  }

  static async getProductBom(productId: string) {
    const product = await db("products").where({ id: productId }).first();
    if (!product) throw new Error("PRODUCT_NOT_FOUND");

    const items = await db("product_bom_items")
      .join("materials", "product_bom_items.material_id", "materials.id")
      .where("product_bom_items.product_id", productId)
      .select(
        "product_bom_items.id",
        "product_bom_items.product_id",
        "product_bom_items.material_id",
        "product_bom_items.quantity_per_unit",
        "materials.sku as material_sku",
        "materials.name as material_name",
        "materials.unit",
        "materials.is_active"
      )
      .orderBy("materials.name", "asc");

    return items.map((item: any) => ({
      ...item,
      quantity_per_unit: Number(item.quantity_per_unit),
    }));
  }

  static async updateProductBom(
    productId: string,
    items: Array<{ material_id: string; quantity_per_unit: number }>,
    userId: string
  ) {
    if (!items || items.length === 0) {
      throw new Error("EMPTY_BOM");
    }

    const matIds = items.map((i) => i.material_id);
    if (new Set(matIds).size !== matIds.length) {
      throw new Error("DUPLICATE_MATERIAL");
    }

    return await db.transaction(async (trx) => {
      const product = await trx("products").where({ id: productId }).first();
      if (!product) throw new Error("PRODUCT_NOT_FOUND");

      for (const item of items) {
        const mat = await trx("materials").where({ id: item.material_id, is_active: true }).first();
        if (!mat) throw new Error("INACTIVE_OR_INVALID_MATERIAL");
      }

      await trx("product_bom_items").where({ product_id: productId }).delete();

      const inserted = await trx("product_bom_items")
        .insert(
          items.map((item) => ({
            product_id: productId,
            material_id: item.material_id,
            quantity_per_unit: item.quantity_per_unit,
          }))
        )
        .returning("*");

      await trx("audit_logs").insert({
        user_id: userId,
        action_type: "UPDATE_PRODUCT_BOM",
        entity_name: "PRODUCT",
        entity_id: productId,
        description: `Updated Master BOM for ${product.sku} (${items.length} materials)`,
      });

      return inserted.map((row: any) => ({
        ...row,
        quantity_per_unit: Number(row.quantity_per_unit),
      }));
    });
  }
}
