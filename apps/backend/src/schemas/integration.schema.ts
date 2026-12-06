import { z } from "zod";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "opc.tcp:", "mqtt:", "mqtts:", "serial:"]);

function isValidIntegrationUri(value: string): boolean {
  try {
    const parsed = new URL(value);
    return ALLOWED_PROTOCOLS.has(parsed.protocol) && Boolean(parsed.hostname || parsed.pathname);
  } catch {
    return false;
  }
}

export const integrationIdParamSchema = z.object({
  params: z.object({
    id: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .regex(/^[a-z0-9-]+$/, "Invalid integration id format"),
  }),
});

export const updateIntegrationSchema = z.object({
  params: integrationIdParamSchema.shape.params,
  body: z
    .object({
      status: z.enum(["connected", "attention", "available"]).optional(),
      endpoint_url: z
        .string()
        .trim()
        .max(500)
        .transform((val) => (val === "" ? null : val))
        .nullable()
        .optional()
        .refine((val) => val === undefined || val === null || isValidIntegrationUri(val), {
          message:
            "Endpoint URL must be a valid URI using http, https, opc.tcp, mqtt, mqtts, or serial protocol",
        }),
      secret_env_var: z
        .string()
        .trim()
        .max(64)
        .transform((val) => (val === "" ? null : val))
        .nullable()
        .optional()
        .refine(
          (val) => val === undefined || val === null || /^[A-Z][A-Z0-9_]{1,63}$/.test(val),
          {
            message: "Secret env var must be an uppercase identifier like SAP_OAUTH_CLIENT_SECRET",
          }
        ),
      config: z
        .record(
          z.string().trim().min(1).max(64),
          z.union([
            z.string().max(255),
            z.number().finite(),
            z.boolean(),
            z.array(z.string().max(64)).max(20),
          ])
        )
        .optional(),
      meta: z.string().trim().min(1).max(255).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

export const ingestEventSchema = z.object({
  params: z.object({
    id: z.enum(["barcode-rfid", "weigh-scale", "opc-ua"]),
  }),
  body: z
    .discriminatedUnion("action", [
      z.object({
        action: z.literal("inventory_receipt"),
        material_id: z.string().uuid().optional(),
        sku: z.string().trim().min(1).max(64).optional(),
        quantity: z.number().finite().positive(),
        reference_id: z.string().trim().min(1).max(120).optional(),
        external_event_id: z.string().trim().min(1).max(128).optional(),
      }),
      z.object({
        action: z.literal("inventory_adjustment"),
        material_id: z.string().uuid().optional(),
        sku: z.string().trim().min(1).max(64).optional(),
        quantity: z.number().finite().refine((v) => v !== 0, {
          message: "Adjustment quantity cannot be zero",
        }),
        reference_id: z.string().trim().min(1).max(120).optional(),
        external_event_id: z.string().trim().min(1).max(128).optional(),
      }),
      z.object({
        action: z.literal("production_output"),
        prodo_id: z.string().uuid(),
        actual_quantity: z.number().finite().positive(),
        external_event_id: z.string().trim().min(1).max(128).optional(),
      }),
    ])
    .refine(
      (d) =>
        d.action === "production_output" || Boolean(d.material_id || d.sku),
      {
        message: "Either material_id or sku must be provided",
      }
    ),
});

export const biFeedQuerySchema = z.object({
  query: z
    .object({
      dataset: z.enum(["summary", "inventory", "production", "quality"]).optional().default("summary"),
      range: z.enum(["7d", "30d", "all", "custom"]).optional().default("30d"),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    })
    .superRefine((data, ctx) => {
      if (data.range === "custom" && (!data.startDate || !data.endDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "startDate and endDate are required when range is 'custom'",
          path: ["startDate"],
        });
      }
    }),
});
