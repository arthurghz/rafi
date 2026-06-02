import { useState } from 'react';
import { Pencil, UtensilsCrossed, X } from 'lucide-react';
import type { CategoryDto, ProductDto } from '@rafi/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useCreateProduct, useUpdateProduct } from './api';

export function ProductDialog({
  product,
  categories,
  onClose,
}: {
  product?: ProductDto;
  categories: CategoryDto[];
  onClose: () => void;
}) {
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const editing = !!product;

  const [name, setName] = useState(product?.name ?? '');
  const [price, setPrice] = useState(product ? String(product.priceGs) : '');
  const [categoryId, setCategoryId] = useState<number | ''>(
    product?.categoryId ?? categories[0]?.id ?? '',
  );
  const [available, setAvailable] = useState(product?.available ?? true);

  const priceGs = Number(price);
  const isPending = createProduct.isPending || updateProduct.isPending;
  const canSubmit =
    name.trim().length > 0 &&
    Number.isFinite(priceGs) &&
    priceGs > 0 &&
    categoryId !== '' &&
    !isPending;

  async function submit() {
    if (!canSubmit) return;
    const body = { name: name.trim(), priceGs, categoryId: Number(categoryId), available };
    if (editing) {
      await updateProduct.mutateAsync({ id: product!.id, body });
    } else {
      await createProduct.mutateAsync(body);
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card className="w-full max-w-md shadow-lg" onClick={(e) => e.stopPropagation()}>
        <CardHeader className="flex-row items-center justify-between border-b border-border">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {editing ? <Pencil className="h-5 w-5" /> : <UtensilsCrossed className="h-5 w-5" />}
            </span>
            <CardTitle>{editing ? 'Editar producto' : 'Nuevo producto'}</CardTitle>
          </div>
          <Button variant="ghost" size="icon" aria-label="Cerrar" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 pt-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="product-name">Nombre</Label>
            <Input
              id="product-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre del producto"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="product-price">Precio</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                ₲
              </span>
              <Input
                id="product-price"
                inputMode="numeric"
                className="pl-7 tabular-nums"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="35000"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="product-category">Categoría</Label>
            <select
              id="product-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}
              className={cn(
                'flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
              )}
            >
              {categories.length === 0 && <option value="">Sin categorías</option>}
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <label
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3 transition-colors',
              available ? 'border-success/40 bg-success/5' : 'bg-card hover:bg-muted/50',
            )}
          >
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <div className="flex flex-col">
              <span className="text-sm font-medium text-foreground">Disponible</span>
              <span className="text-xs text-muted-foreground">
                Visible para tomar pedidos
              </span>
            </div>
          </label>
        </CardContent>
        <CardFooter className="justify-end border-t border-border pt-4">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!canSubmit} onClick={submit}>
            {isPending ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear producto'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
