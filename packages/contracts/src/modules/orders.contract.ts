import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { Id, Money, OrderModality, OrderState, PaginationQuery, ErrorResponse } from '../shared/primitives';

const c = initContract();

/**
 * An order line. Content is STRUCTURED (productId + label + structured fractions/modifiers),
 * never the legacy delimited strings (OPCION_A/OPCION_B##MOD). Fractions/modifiers are
 * modelled fully in the menu milestone (M3); kept light here.
 */
export const OrderItemDto = z.object({
  id: Id,
  productId: Id.nullable(),
  label: z.string(),
  quantity: z.number().int().positive(),
  priceGs: Money,
});
export type OrderItemDto = z.infer<typeof OrderItemDto>;

export const OrderDto = z.object({
  id: Id,
  code: z.number().int(),
  customerName: z.string(),
  phone: z.string().nullable(),
  modality: OrderModality,
  state: OrderState,
  priority: z.number().int(),
  totalGs: Money,
  prepStageId: Id.nullable(),
  assignedToId: Id.nullable().optional(),
  note: z.string().nullable(),
  paymentMethod: z.string().nullable(),
  paid: z.boolean(),
  factura: z.boolean(),
  items: z.array(OrderItemDto),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type OrderDto = z.infer<typeof OrderDto>;

export const PaymentMethod = z.enum(['CASH', 'CARD', 'QR', 'TRANSFER']);
export type PaymentMethod = z.infer<typeof PaymentMethod>;

/** Request line — price is resolved server-side, never trusted from the client. */
const CreateOrderItem = z.object({
  productId: Id,
  quantity: z.number().int().positive().default(1),
});

export const ordersContract = c.router({
  list: {
    method: 'GET',
    path: '/orders',
    query: PaginationQuery.extend({ state: OrderState.optional() }),
    responses: {
      200: z.object({
        data: z.array(OrderDto),
        page: z.number(),
        pageSize: z.number(),
        total: z.number(),
      }),
    },
    summary: 'List & filter orders (RF-PED-006)',
  },
  create: {
    method: 'POST',
    path: '/orders',
    body: z.object({
      customerName: z.string().min(1),
      phone: z.string().optional(),
      modality: OrderModality.default('PICKUP'),
      note: z.string().optional(),
      items: z.array(CreateOrderItem).min(1),
    }),
    responses: {
      201: OrderDto,
      400: ErrorResponse,
    },
    summary: 'Create order (RF-PED-001)',
  },
  get: {
    method: 'GET',
    path: '/orders/:id',
    pathParams: z.object({ id: z.coerce.number().int() }),
    responses: { 200: OrderDto, 404: ErrorResponse },
    summary: 'Get order by id',
  },
  setState: {
    method: 'PATCH',
    path: '/orders/:id/state',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: z.object({ state: OrderState }),
    responses: { 200: OrderDto, 404: ErrorResponse },
    summary: 'Change general state (RF-PED-003)',
  },
  setPriority: {
    method: 'PATCH',
    path: '/orders/:id/priority',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: z.object({ priority: z.number().int().min(1).max(5) }),
    responses: { 200: OrderDto, 404: ErrorResponse },
    summary: 'Change priority — >=2 is urgent (RF-PED-009)',
  },
  setStage: {
    method: 'PATCH',
    path: '/orders/:id/stage',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: z.object({ prepStageId: Id }),
    responses: { 200: OrderDto, 404: ErrorResponse },
    summary: 'Advance prep stage (RF-COC-002)',
  },
  setPayment: {
    method: 'PATCH',
    path: '/orders/:id/payment',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: z.object({ paymentMethod: PaymentMethod, paid: z.boolean() }),
    responses: { 200: OrderDto, 404: ErrorResponse },
    summary: 'Set payment method/state (RF-PAY-001)',
  },
});
