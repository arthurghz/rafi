import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrderModality, OrderState } from '@rafi/contracts';
import { client } from '@/lib/api';

export function useOrders() {
  return useQuery({
    queryKey: ['orders'],
    queryFn: async () => {
      const res = await client.orders.list({ query: { page: 1, pageSize: 50 } });
      if (res.status !== 200) throw new Error('No se pudieron cargar los pedidos');
      return res.body;
    },
  });
}

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: async () => {
      const res = await client.menu.listProducts();
      if (res.status !== 200) throw new Error('No se pudieron cargar los productos');
      return res.body;
    },
  });
}

export interface CreateOrderInput {
  customerName: string;
  modality: OrderModality;
  note?: string;
  items: { productId: number; quantity: number }[];
}

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateOrderInput) => {
      const res = await client.orders.create({ body: input });
      if (res.status !== 201) throw new Error('No se pudo crear el pedido');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  });
}

export function useSetPriority() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, priority }: { id: number; priority: number }) => {
      const res = await client.orders.setPriority({ params: { id }, body: { priority } });
      if (res.status !== 200) throw new Error('No se pudo cambiar la prioridad');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  });
}

export function useSetState() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, state }: { id: number; state: OrderState }) => {
      const res = await client.orders.setState({ params: { id }, body: { state } });
      if (res.status !== 200) throw new Error('No se pudo cambiar el estado');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  });
}
