import { z } from 'zod';
import { OrderDto } from '../modules/orders.contract';
import { DriverLocationDto } from '../modules/delivery.contract';

export const PROTOCOL_VERSION = 1;

/**
 * Server → client realtime business events. Payloads MIRROR the REST DTOs
 * (an order event carries the same OrderDto a REST call would return), so the
 * client can patch its cache without a refetch. RF-PED-007 / RF-DEL-008.
 */
export const serverEvents = {
  'order.created': OrderDto,
  'order.updated': OrderDto,
  'driver.location': DriverLocationDto,
} as const;

export type ServerEvents = {
  'order.created': z.infer<typeof OrderDto>;
  'order.updated': z.infer<typeof OrderDto>;
  'driver.location': z.infer<typeof DriverLocationDto>;
};

/** Socket handshake auth — JWT access token, same secret as REST. */
export const HandshakeAuth = z.object({
  token: z.string(),
});
export type HandshakeAuth = z.infer<typeof HandshakeAuth>;
