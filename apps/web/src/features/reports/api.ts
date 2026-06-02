import { useQuery } from '@tanstack/react-query';
import { client } from '@/lib/api';

export function useDailySales(date: string) {
  return useQuery({
    queryKey: ['reports', 'daily-sales', date],
    queryFn: async () => {
      const res = await client.reports.dailySales({ query: { date } });
      if (res.status !== 200) throw new Error('No se pudo cargar el resumen de ventas');
      return res.body;
    },
  });
}

export function useTopProducts(date: string) {
  return useQuery({
    queryKey: ['reports', 'top-products', date],
    queryFn: async () => {
      const res = await client.reports.topProducts({ query: { date } });
      if (res.status !== 200) throw new Error('No se pudieron cargar los productos vendidos');
      return res.body;
    },
  });
}
