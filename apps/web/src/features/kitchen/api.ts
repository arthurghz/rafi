import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from '@/lib/api';

export function useKitchenBoard() {
  return useQuery({
    queryKey: ['kitchen', 'board'],
    queryFn: async () => {
      const res = await client.kitchen.board();
      if (res.status !== 200) throw new Error('No se pudo cargar la cocina');
      return res.body;
    },
  });
}

export function useSetStage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, prepStageId }: { id: number; prepStageId: number }) => {
      const res = await client.orders.setStage({ params: { id }, body: { prepStageId } });
      if (res.status !== 200) throw new Error('No se pudo avanzar el pedido');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kitchen'] }),
  });
}
