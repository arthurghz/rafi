import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { UserDto, ErrorResponse } from '../shared/primitives';

const c = initContract();

export const Tokens = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});

/** RF-USR-001 (login), RF-USR-003 (session/refresh). */
export const authContract = c.router({
  login: {
    method: 'POST',
    path: '/auth/login',
    body: z.object({
      username: z.string().min(1),
      password: z.string().min(1),
    }),
    responses: {
      200: Tokens.extend({ user: UserDto }),
      401: ErrorResponse,
    },
    summary: 'Login (RF-USR-001)',
  },
  refresh: {
    method: 'POST',
    path: '/auth/refresh',
    body: z.object({ refreshToken: z.string().min(1) }),
    responses: {
      200: Tokens,
      401: ErrorResponse,
    },
    summary: 'Refresh tokens (RF-USR-003)',
  },
  me: {
    method: 'GET',
    path: '/auth/me',
    responses: {
      200: UserDto,
      401: ErrorResponse,
    },
    summary: 'Current authenticated user',
  },
});
