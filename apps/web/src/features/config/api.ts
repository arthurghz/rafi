import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from '@/lib/api';

export function usePrepStages() {
  return useQuery({
    queryKey: ['config', 'prep-stages'],
    queryFn: async () => {
      const res = await client.config.listPrepStages();
      if (res.status !== 200) throw new Error('No se pudo cargar el pipeline de preparación');
      return res.body;
    },
  });
}

export function useTheme() {
  return useQuery({
    queryKey: ['config', 'theme'],
    queryFn: async () => {
      const res = await client.config.getTheme();
      if (res.status !== 200) throw new Error('No se pudo cargar el tema');
      return res.body;
    },
  });
}

export function useSetTheme() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tokens: Record<string, string>) => {
      const res = await client.config.setTheme({ body: { tokens } });
      if (res.status !== 200) throw new Error('No se pudo guardar el tema');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['config', 'theme'] }),
  });
}
