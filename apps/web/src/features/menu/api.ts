import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from '@/lib/api';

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

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const res = await client.menu.listCategories();
      if (res.status !== 200) throw new Error('No se pudieron cargar las categorías');
      return res.body;
    },
  });
}

export interface ProductInput {
  name: string;
  priceGs: number;
  categoryId: number;
  divisible?: boolean;
  available?: boolean;
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: ProductInput) => {
      const res = await client.menu.createProduct({ body });
      if (res.status !== 201) throw new Error('No se pudo crear el producto');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: number; body: Partial<ProductInput> }) => {
      const res = await client.menu.updateProduct({ params: { id }, body });
      if (res.status !== 200) throw new Error('No se pudo actualizar el producto');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const res = await client.menu.deleteProduct({ params: { id }, body: {} });
      if (res.status !== 200) throw new Error('No se pudo eliminar el producto');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const res = await client.menu.createCategory({ body: { name } });
      if (res.status !== 201) throw new Error('No se pudo crear la categoría');
      return res.body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
  });
}
