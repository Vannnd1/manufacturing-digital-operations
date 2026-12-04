import { z } from "zod";

export const createUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    email: z
      .string()
      .email()
      .max(255)
      .transform((val) => val.trim().toLowerCase()),
    password: z.string().min(8).max(128),
    role_id: z.string().uuid(),
  }),
});

export const updateUserSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(120).optional(),
      role_id: z.string().uuid().optional(),
      is_active: z.boolean().optional(),
      password: z.string().min(8).max(128).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});
