import { useQuery } from '@tanstack/react-query';
import { client } from '@/lib/api';

export function useDailySales() {
  return useQuery({
    queryKey: ['reports', 'daily-sales', 'today'],
    queryFn: async () => {
      const res = await client.reports.dailySales({ query: {} });
      if (res.status !== 200) throw new Error('No se pudo cargar el resumen');
      return res.body;
    },
  });
}

export function useTopProducts() {
  return useQuery({
    queryKey: ['reports', 'top-products', 'today'],
    queryFn: async () => {
      const res = await client.reports.topProducts({ query: {} });
      if (res.status !== 200) throw new Error('No se pudieron cargar los productos');
      return res.body;
    },
  });
}
