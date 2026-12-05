import { z } from "zod";

export const createSupplierSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Supplier name is required").max(255),
    contact_info: z.string().trim().max(255).optional(),
    is_active: z.boolean().default(true),
  }),
});

export const updateSupplierSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z
    .object({
      name: z.string().trim().min(1, "Supplier name cannot be empty").max(255).optional(),
      contact_info: z.string().trim().max(255).optional(),
      is_active: z.boolean().optional(),
    })
    .refine((val) => val.name !== undefined || val.contact_info !== undefined || val.is_active !== undefined, {
      message: "At least one field must be provided for update",
    }),
});

export const supplierIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
});
