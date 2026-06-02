import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { Id, Money, ErrorResponse } from '../shared/primitives';

const c = initContract();

export const ProductDto = z.object({
  id: Id,
  name: z.string(),
  priceGs: Money,
  divisible: z.boolean(),
  available: z.boolean(),
  categoryId: Id,
});
export type ProductDto = z.infer<typeof ProductDto>;

export const CategoryDto = z.object({
  id: Id,
  name: z.string(),
});
export type CategoryDto = z.infer<typeof CategoryDto>;

const ProductInput = z.object({
  name: z.string().min(1),
  priceGs: Money,
  categoryId: Id,
  divisible: z.boolean().optional(),
  available: z.boolean().optional(),
});

/** RF-MEN-001/005 — product catalog + admin CRUD. */
export const menuContract = c.router({
  listProducts: {
    method: 'GET',
    path: '/products',
    responses: { 200: z.array(ProductDto) },
    summary: 'List products (RF-MEN-001)',
  },
  createProduct: {
    method: 'POST',
    path: '/products',
    body: ProductInput,
    responses: { 201: ProductDto, 400: ErrorResponse },
    summary: 'Create product (RF-MEN-005)',
  },
  updateProduct: {
    method: 'PATCH',
    path: '/products/:id',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: ProductInput.partial(),
    responses: { 200: ProductDto, 404: ErrorResponse },
    summary: 'Update product (RF-MEN-005)',
  },
  deleteProduct: {
    method: 'DELETE',
    path: '/products/:id',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: z.object({}).optional(),
    responses: { 200: z.object({ id: Id }), 404: ErrorResponse },
    summary: 'Delete product (RF-MEN-005)',
  },
  listCategories: {
    method: 'GET',
    path: '/categories',
    responses: { 200: z.array(CategoryDto) },
    summary: 'List categories (RF-MEN-001)',
  },
  createCategory: {
    method: 'POST',
    path: '/categories',
    body: z.object({ name: z.string().min(1) }),
    responses: { 201: CategoryDto },
    summary: 'Create category (RF-MEN-005)',
  },
});
