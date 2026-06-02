import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CircleSlash,
  Pencil,
  Plus,
  Tag,
  Tags,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { ProductDto } from '@rafi/contracts';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatGs } from '@/lib/format';
import { useCategories, useCreateCategory, useDeleteProduct, useProducts } from './api';
import { ProductDialog } from './product-dialog';

export function MenuPage() {
  const products = useProducts();
  const categories = useCategories();
  const deleteProduct = useDeleteProduct();

  const [dialog, setDialog] = useState<{ product?: ProductDto } | null>(null);

  const categoryName = useMemo(() => {
    const map = new Map<number, string>();
    categories.data?.forEach((c) => map.set(c.id, c.name));
    return (id: number) => map.get(id) ?? '—';
  }, [categories.data]);

  const isLoading = products.isLoading || categories.isLoading;
  const items = products.data ?? [];
  const availableCount = items.filter((p) => p.available).length;
  const categoryCount = categories.data?.length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Menú"
        description="Administrá productos y categorías"
        icon={<BookOpen className="h-6 w-6" />}
        actions={
          <Button
            size="sm"
            disabled={categories.data?.length === 0}
            onClick={() => setDialog({})}
          >
            <Plus className="h-4 w-4" /> Nuevo producto
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Productos"
          value={items.length}
          icon={<UtensilsCrossed className="h-6 w-6" />}
        />
        <StatCard
          label="Disponibles"
          value={availableCount}
          icon={<CheckCircle2 className="h-6 w-6" />}
          accent="bg-success/10 text-success"
        />
        <StatCard
          label="Categorías"
          value={categoryCount}
          icon={<Tags className="h-6 w-6" />}
          accent="bg-accent text-accent-foreground"
        />
      </div>

      {products.isError && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-4 text-sm font-medium text-destructive">
            No se pudieron cargar los productos.
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Productos</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col gap-3 p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="m-4 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-6 py-12 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <UtensilsCrossed className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-sm font-medium">No hay productos todavía</p>
                  <p className="text-sm text-muted-foreground">
                    {categoryCount === 0
                      ? 'Creá una categoría primero para empezar.'
                      : 'Agregá tu primer producto al menú.'}
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={categoryCount === 0}
                  onClick={() => setDialog({})}
                >
                  <Plus className="h-4 w-4" /> Nuevo producto
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Producto</th>
                      <th className="px-4 py-3 font-medium">Categoría</th>
                      <th className="px-4 py-3 text-right font-medium">Precio</th>
                      <th className="px-4 py-3 font-medium">Estado</th>
                      <th className="px-4 py-3 text-right font-medium">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((product) => (
                      <tr
                        key={product.id}
                        className="border-b border-border transition-colors last:border-0 hover:bg-muted/50"
                      >
                        <td className="px-4 py-3 font-medium">{product.name}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                            <Tag className="h-3.5 w-3.5" />
                            {categoryName(product.categoryId)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-primary">
                          {formatGs(product.priceGs)}
                        </td>
                        <td className="px-4 py-3">
                          {product.available ? (
                            <Badge variant="success" className="gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Disponible
                            </Badge>
                          ) : (
                            <Badge variant="neutral" className="gap-1">
                              <CircleSlash className="h-3 w-3" /> No disponible
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-9 w-9"
                              aria-label="Editar"
                              onClick={() => setDialog({ product })}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-9 w-9 border-destructive/30 text-destructive hover:bg-destructive/10"
                              aria-label="Eliminar"
                              disabled={deleteProduct.isPending}
                              onClick={() => {
                                if (confirm(`¿Eliminar "${product.name}"?`)) {
                                  deleteProduct.mutate(product.id);
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <CategoriesCard />
      </div>

      {dialog && (
        <ProductDialog
          product={dialog.product}
          categories={categories.data ?? []}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function CategoriesCard() {
  const categories = useCategories();
  const createCategory = useCreateCategory();
  const [name, setName] = useState('');

  const canAdd = name.trim().length > 0 && !createCategory.isPending;
  const list = categories.data ?? [];

  async function add() {
    if (!canAdd) return;
    await createCategory.mutateAsync(name.trim());
    setName('');
  }

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tags className="h-4 w-4 text-primary" /> Categorías
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Tags className="h-6 w-6" />
            </span>
            <p className="text-sm text-muted-foreground">No hay categorías todavía.</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {list.map((cat) => (
              <span
                key={cat.id}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1.5',
                  'text-sm font-medium text-foreground',
                )}
              >
                <Tag className="h-3.5 w-3.5 text-primary" />
                {cat.name}
              </span>
            ))}
          </div>
        )}

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nueva categoría"
          />
          <Button type="submit" variant="outline" disabled={!canAdd}>
            <Plus className="h-4 w-4" /> Agregar
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
