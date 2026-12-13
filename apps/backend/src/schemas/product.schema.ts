import { z } from "zod";

export const createProductSchema = z.object({
  body: z.object({
    sku: z.string().min(1).max(50),
    name: z.string().min(1).max(255),
    unit: z.string().min(1).max(50).default("pcs"),
  }),
});

export const productIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
});

export const updateProductBomSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    items: z
      .array(
        z.object({
          material_id: z.string().uuid(),
          quantity_per_unit: z.number().positive(),
        })
      )
      .min(1),
  }),
});
