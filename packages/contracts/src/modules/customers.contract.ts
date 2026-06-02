import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { Id, ErrorResponse } from '../shared/primitives';

const c = initContract();

export const CustomerDto = z.object({
  id: Id,
  name: z.string(),
  ruc: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  createdAt: z.string(),
});
export type CustomerDto = z.infer<typeof CustomerDto>;

const CustomerInput = z.object({
  name: z.string().min(1),
  ruc: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
});

/** RF-CLI-001/002/003 — customer record, search, RUC lookup. */
export const customersContract = c.router({
  list: {
    method: 'GET',
    path: '/customers',
    query: z.object({ query: z.string().optional() }),
    responses: { 200: z.array(CustomerDto) },
    summary: 'Search customers (RF-CLI-002)',
  },
  create: {
    method: 'POST',
    path: '/customers',
    body: CustomerInput,
    responses: { 201: CustomerDto },
    summary: 'Create customer (RF-CLI-001)',
  },
  get: {
    method: 'GET',
    path: '/customers/:id',
    pathParams: z.object({ id: z.coerce.number().int() }),
    responses: { 200: CustomerDto, 404: ErrorResponse },
  },
  update: {
    method: 'PATCH',
    path: '/customers/:id',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: CustomerInput.partial(),
    responses: { 200: CustomerDto, 404: ErrorResponse },
  },
  lookupRuc: {
    method: 'GET',
    path: '/customers/ruc/:ruc',
    pathParams: z.object({ ruc: z.string() }),
    responses: {
      200: z.object({ ruc: z.string(), razonSocial: z.string() }),
      404: ErrorResponse,
    },
    summary: 'RUC lookup via turuc (RF-CLI-003)',
  },
});
