import { z } from 'zod';

/**
 * Cross-cutting primitives reused by every module contract.
 * Money is ALWAYS an integer in Guaraníes (Gs) — never a float, never a string.
 */

export const Money = z.number().int().nonnegative().describe('Guaraníes (integer, no decimals)');
export const Id = z.number().int().positive();

export const RoleCode = z.enum(['ADMIN', 'CASHIER', 'KITCHEN', 'DELIVERY']);
export type RoleCode = z.infer<typeof RoleCode>;

/** Order delivery modality (configurable in the domain; fixed set for M1). RF-PED-001. */
export const OrderModality = z.enum(['DELIVERY', 'PICKUP', 'DINE_IN']);
export type OrderModality = z.infer<typeof OrderModality>;

/** General order state machine. RF-PED-003 / RN-EST-1..6. */
export const OrderState = z.enum(['VIGENTE', 'EN_TRANSITO', 'FINALIZADO']);
export type OrderState = z.infer<typeof OrderState>;

export const ErrorResponse = z.object({
  statusCode: z.number(),
  error: z.string(),
  message: z.string(),
});
export type ErrorResponse = z.infer<typeof ErrorResponse>;

/** Standard pagination query (coerced from query strings). */
export const PaginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const UserDto = z.object({
  id: Id,
  username: z.string(),
  name: z.string(),
  role: RoleCode,
});
export type UserDto = z.infer<typeof UserDto>;
