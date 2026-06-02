import { useMutation, useQuery } from '@tanstack/react-query';
import { client } from '@/lib/api';

export function useZones() {
  return useQuery({
    queryKey: ['delivery', 'zones'],
    queryFn: async () => {
      const res = await client.delivery.listZones();
      if (res.status !== 200) throw new Error('No se pudieron cargar las zonas');
      return res.body;
    },
  });
}

export interface QuoteInput {
  lat: number;
  lon: number;
}

export function useQuote() {
  return useMutation({
    mutationFn: async ({ lat, lon }: QuoteInput) => {
      const res = await client.delivery.quote({ body: { lat, lon } });
      if (res.status !== 200) throw new Error('No se pudo cotizar el envío');
      return res.body;
    },
  });
}

export function useQuoteByAddress() {
  return useMutation({
    mutationFn: async (address: string) => {
      const res = await client.delivery.quoteByAddress({ body: { address } });
      if (res.status !== 200) throw new Error('No se pudo cotizar el envío');
      return res.body;
    },
  });
}
