import { initContract } from '@ts-rest/core';
import { z } from 'zod';
import { Id, Money, ErrorResponse } from '../shared/primitives';
import { OrderDto } from './orders.contract';

const c = initContract();

export const DriverDto = z.object({
  id: Id,
  name: z.string(),
  username: z.string(),
});
export type DriverDto = z.infer<typeof DriverDto>;

export const DriverLocationDto = z.object({
  driverId: Id,
  driverName: z.string(),
  lat: z.number(),
  lon: z.number(),
  updatedAt: z.string(),
});
export type DriverLocationDto = z.infer<typeof DriverLocationDto>;

export const ZoneDto = z.object({
  id: Id,
  name: z.string(),
  priority: z.number().int(),
  feeGs: Money,
});
export type ZoneDto = z.infer<typeof ZoneDto>;

export const QuoteResult = z.object({
  covered: z.boolean(),
  zoneId: Id.nullable(),
  zoneName: z.string().nullable(),
  feeGs: Money.nullable(),
});
export type QuoteResult = z.infer<typeof QuoteResult>;

/** Result of quoting by a free-text address (geocoded server-side, then point-in-polygon). */
export const AddressQuoteResult = z.object({
  found: z.boolean(), // geocoding resolved the address to a point
  resolvedAddress: z.string().nullable(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  covered: z.boolean(),
  zoneId: Id.nullable(),
  zoneName: z.string().nullable(),
  feeGs: Money.nullable(),
});
export type AddressQuoteResult = z.infer<typeof AddressQuoteResult>;

/** RF-DEL-001/002 — coverage zones and point-in-polygon delivery cost. */
export const deliveryContract = c.router({
  listZones: {
    method: 'GET',
    path: '/delivery/zones',
    responses: { 200: z.array(ZoneDto) },
    summary: 'List coverage zones (RF-DEL-002)',
  },
  quote: {
    method: 'POST',
    path: '/delivery/quote',
    body: z.object({ lat: z.number(), lon: z.number() }),
    responses: { 200: QuoteResult },
    summary: 'Delivery cost by point-in-polygon (RF-DEL-001)',
  },
  quoteByAddress: {
    method: 'POST',
    path: '/delivery/quote-address',
    body: z.object({ address: z.string().min(1) }),
    responses: { 200: AddressQuoteResult },
    summary: 'Delivery cost by address — geocode (OpenStreetMap) + point-in-polygon (RF-DEL-001/008)',
  },
  // ── Drivers & live tracking (RF-DEL-003/004/008, RF-USR DELIVERY role) ──
  listDrivers: {
    method: 'GET',
    path: '/delivery/drivers',
    responses: { 200: z.array(DriverDto) },
    summary: 'List delivery drivers (RF-DEL-004)',
  },
  assignDriver: {
    method: 'PATCH',
    path: '/delivery/orders/:id/assign',
    pathParams: z.object({ id: z.coerce.number().int() }),
    body: z.object({ driverId: Id.nullable() }),
    responses: { 200: OrderDto, 404: ErrorResponse },
    summary: 'Assign / unassign a driver to an order (RF-DEL-004)',
  },
  myOrders: {
    method: 'GET',
    path: '/delivery/my-orders',
    responses: { 200: z.array(OrderDto) },
    summary: "Current driver's assigned, unfinished orders (RF-DEL-004)",
  },
  postLocation: {
    method: 'POST',
    path: '/delivery/location',
    body: z.object({ lat: z.number(), lon: z.number() }),
    responses: { 200: z.object({ ok: z.boolean() }) },
    summary: 'Driver pushes their live GPS location (RF-DEL-008)',
  },
  locations: {
    method: 'GET',
    path: '/delivery/locations',
    responses: { 200: z.array(DriverLocationDto) },
    summary: 'Latest known location of every driver (RF-DEL-008)',
  },
});
