import { z } from "zod";

export const algerianPhoneSchema = z.string().trim().regex(
  /^(?:\+213|0)(?:5|6|7)\d{8}$/,
  "Invalid Algerian phone number",
);

export const passwordSchema = z.string().min(10).max(128);
export const displayNameSchema = z.string().trim().min(2).max(80);
export const publicAccountRoleSchema = z.enum(["customer", "artisan"]);

export const registerSchema = z.object({
  phone: algerianPhoneSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
  roles: z.array(publicAccountRoleSchema).min(1).max(2).default(["customer"])
    .refine(values => new Set(values).size === values.length, "Duplicate roles are not allowed"),
}).strict();

export const requestOtpSchema = z.object({
  phone: algerianPhoneSchema,
}).strict();

export const verifyOtpSchema = z.object({
  challengeId: z.string().min(10).max(40),
  code: z.string().regex(/^\d{6}$/),
}).strict();

export const loginSchema = z.object({
  phone: algerianPhoneSchema,
  password: passwordSchema,
}).strict();

export const refreshSchema = z.object({
  refreshToken: z.string().min(32).max(128),
}).strict();

export const logoutSchema = refreshSchema;
export const emptyInputSchema = z.object({}).strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;

export const blockUserSchema = z.object({
  reason: z.string().trim().max(300).optional(),
}).strict();

export type BlockUserInput = z.infer<typeof blockUserSchema>;
