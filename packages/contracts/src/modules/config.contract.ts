import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { Id } from '../shared/primitives';

const c = initContract();

export const PrepStageDto = z.object({
  id: Id,
  name: z.string(),
  position: z.number().int(),
  color: z.string().nullable(),
});
export type PrepStageDto = z.infer<typeof PrepStageDto>;

/** RF-CFG-002 — prep pipeline stages and theme tokens (configurable). */
export const configContract = c.router({
  listPrepStages: {
    method: 'GET',
    path: '/config/prep-stages',
    responses: { 200: z.array(PrepStageDto) },
    summary: 'List prep pipeline stages (RF-COC-002)',
  },
  getTheme: {
    method: 'GET',
    path: '/config/theme',
    responses: { 200: z.object({ tokens: z.record(z.string()) }) },
    summary: 'Get theme tokens (RF-CFG-002)',
  },
  setTheme: {
    method: 'PUT',
    path: '/config/theme',
    body: z.object({ tokens: z.record(z.string()) }),
    responses: { 200: z.object({ tokens: z.record(z.string()) }) },
    summary: 'Update theme tokens (RF-CFG-002)',
  },
});
