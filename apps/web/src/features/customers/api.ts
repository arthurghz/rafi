import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from '@/lib/api';

export function useCustomers(query: string) {
  return useQuery({
    queryKey: ['customers', query],
    queryFn: async () => {
      const res = await client.customers.list({
        query: query ? { query } : {},
      });
      if (res.status !== 200) throw new Error('No se pudieron cargar los clientes');
      return res.body;
    },
  });
}

export interface CustomerInput {
  name: string;
  ruc?: string;
  phone?: string;
  address?: string;
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CustomerInput) => {
      const res = await client.customers.create({ body });
      if (res.status !== 201) throw new Error('No se pudo crear el cliente');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: number; body: CustomerInput }) => {
      const res = await client.customers.update({ params: { id }, body });
      if (res.status !== 200) throw new Error('No se pudo actualizar el cliente');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useLookupRuc() {
  return useMutation({
    mutationFn: async (ruc: string) => {
      const res = await client.customers.lookupRuc({ params: { ruc } });
      if (res.status !== 200) throw new Error('No se encontró el RUC');
      return res.body;
    },
  });
}
