import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from '@/lib/api';

export function useDrivers() {
  return useQuery({
    queryKey: ['delivery', 'drivers'],
    queryFn: async () => {
      const res = await client.delivery.listDrivers();
      if (res.status !== 200) throw new Error('No se pudieron cargar los repartidores');
      return res.body;
    },
  });
}

export function useDriverLocations() {
  return useQuery({
    queryKey: ['delivery', 'locations'],
    queryFn: async () => {
      const res = await client.delivery.locations();
      if (res.status !== 200) throw new Error('No se pudieron cargar las ubicaciones');
      return res.body;
    },
  });
}

export function useDeliveryOrders() {
  return useQuery({
    queryKey: ['delivery', 'orders'],
    queryFn: async () => {
      const res = await client.orders.list({ query: { page: 1, pageSize: 50 } });
      if (res.status !== 200) throw new Error('No se pudieron cargar los pedidos');
      return res.body.data.filter((o) => o.modality === 'DELIVERY');
    },
  });
}

export function useMyDeliveries() {
  return useQuery({
    queryKey: ['delivery', 'my-orders'],
    queryFn: async () => {
      const res = await client.delivery.myOrders();
      if (res.status !== 200) throw new Error('No se pudieron cargar tus entregas');
      return res.body;
    },
  });
}

export function useAssignDriver() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, driverId }: { id: number; driverId: number | null }) => {
      const res = await client.delivery.assignDriver({ params: { id }, body: { driverId } });
      if (res.status !== 200) throw new Error('No se pudo asignar el repartidor');
      return res.body;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['delivery', 'orders'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function usePostLocation() {
  return useMutation({
    mutationFn: async ({ lat, lon }: { lat: number; lon: number }) => {
      const res = await client.delivery.postLocation({ body: { lat, lon } });
      if (res.status !== 200) throw new Error('No se pudo enviar la ubicación');
      return res.body;
    },
  });
}

export function useMarkDelivered() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await client.orders.setState({ params: { id }, body: { state: 'FINALIZADO' } });
      if (res.status !== 200) throw new Error('No se pudo marcar como entregado');
      return res.body;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['delivery', 'my-orders'] });
      qc.invalidateQueries({ queryKey: ['delivery', 'orders'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}
