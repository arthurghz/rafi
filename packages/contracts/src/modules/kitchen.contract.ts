import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { Id } from '../shared/primitives';
import { OrderDto } from './orders.contract';

const c = initContract();

export const KitchenStageDto = z.object({
  id: Id,
  name: z.string(),
  position: z.number().int(),
  color: z.string().nullable(),
  orders: z.array(OrderDto),
});
export type KitchenStageDto = z.infer<typeof KitchenStageDto>;

/** RF-COC-001/002 — kitchen display board grouped by configurable prep stage. */
export const kitchenContract = c.router({
  board: {
    method: 'GET',
    path: '/kitchen/board',
    responses: {
      200: z.object({ stages: z.array(KitchenStageDto) }),
    },
    summary: 'Kitchen board grouped by prep stage (RF-COC-001)',
  },
});
