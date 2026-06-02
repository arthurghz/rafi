import { initContract } from '@ts-rest/core';
import { authContract } from './modules/auth.contract';
import { ordersContract } from './modules/orders.contract';
import { menuContract } from './modules/menu.contract';
import { kitchenContract } from './modules/kitchen.contract';
import { deliveryContract } from './modules/delivery.contract';
import { customersContract } from './modules/customers.contract';
import { reportsContract } from './modules/reports.contract';
import { configContract } from './modules/config.contract';

const c = initContract();

/**
 * The root contract. `pathPrefix` adds /api/v1 to every route, so the web client
 * (which uses this object) hits /api/v1/... The server applies the same prefix via
 * Nest's global prefix and binds each sub-contract per controller.
 */
export const contract = c.router(
  {
    auth: authContract,
    orders: ordersContract,
    menu: menuContract,
    kitchen: kitchenContract,
    delivery: deliveryContract,
    customers: customersContract,
    reports: reportsContract,
    config: configContract,
  },
  { pathPrefix: '/api/v1' },
);

export type Contract = typeof contract;
