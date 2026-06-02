import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { OrderDto } from '@rafi/contracts';
import { getSocket } from '@/lib/socket';

/**
 * Subscribes to order.created / order.updated and invalidates the orders query
 * so every connected board updates live. RF-PED-007.
 */
export function RealtimeBridge() {
  const qc = useQueryClient();
  useEffect(() => {
    const socket = getSocket();
    const onChange = (_order: OrderDto) => {
      qc.invalidateQueries({ queryKey: ['orders'] });
    };
    socket.on('order.created', onChange);
    socket.on('order.updated', onChange);
    return () => {
      socket.off('order.created', onChange);
      socket.off('order.updated', onChange);
    };
  }, [qc]);
  return null;
}
