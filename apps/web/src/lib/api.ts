import { initClient, tsRestFetchApi } from '@ts-rest/core';
import { contract } from '@rafi/contracts';

const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

const ACCESS = 'rafi.access';
const REFRESH = 'rafi.refresh';

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS);
  },
  get refresh() {
    return localStorage.getItem(REFRESH);
  },
  set(access: string, refresh: string) {
    localStorage.setItem(ACCESS, access);
    localStorage.setItem(REFRESH, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

/**
 * Typed client derived directly from the frozen contract. A custom fetcher injects
 * the current access token per request, so token changes are always picked up.
 */
export const client = initClient(contract, {
  baseUrl,
  baseHeaders: {},
  api: async (args) => {
    const token = tokenStore.access;
    return tsRestFetchApi({
      ...args,
      headers: {
        ...args.headers,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
    });
  },
});
