import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { Id, Money } from '../shared/primitives';

const c = initContract();

/** RF-REP-001/002 — daily sales and products sold. */
export const reportsContract = c.router({
  dailySales: {
    method: 'GET',
    path: '/reports/daily-sales',
    query: z.object({ date: z.string().optional() }), // YYYY-MM-DD; defaults to today
    responses: {
      200: z.object({
        date: z.string(),
        orderCount: z.number().int(),
        totalGs: Money,
        byModality: z.array(
          z.object({ modality: z.string(), count: z.number().int(), totalGs: Money }),
        ),
      }),
    },
    summary: 'Daily sales report (RF-REP-001)',
  },
  topProducts: {
    method: 'GET',
    path: '/reports/top-products',
    query: z.object({ date: z.string().optional() }),
    responses: {
      200: z.array(
        z.object({
          productId: Id.nullable(),
          name: z.string(),
          quantity: z.number().int(),
          totalGs: Money,
        }),
      ),
    },
    summary: 'Products sold report (RF-REP-002)',
  },
});
