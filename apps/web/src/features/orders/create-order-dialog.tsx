import { useMemo, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { OrderModality } from '@rafi/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { formatGs } from '@/lib/format';
import { useCreateOrder, useProducts } from './api';

const MODALITIES: { value: OrderModality; label: string }[] = [
  { value: 'PICKUP', label: 'Retiro' },
  { value: 'DELIVERY', label: 'Delivery' },
  { value: 'DINE_IN', label: 'En local' },
];

export function CreateOrderDialog({ onClose }: { onClose: () => void }) {
  const { data: products } = useProducts();
  const createOrder = useCreateOrder();
  const [customerName, setCustomerName] = useState('');
  const [modality, setModality] = useState<OrderModality>('PICKUP');
  const [qty, setQty] = useState<Record<number, number>>({});

  const total = useMemo(() => {
    if (!products) return 0;
    return products.reduce((sum, p) => sum + (qty[p.id] ?? 0) * p.priceGs, 0);
  }, [products, qty]);

  const items = Object.entries(qty)
    .filter(([, q]) => q > 0)
    .map(([id, q]) => ({ productId: Number(id), quantity: q }));

  const canSubmit = customerName.trim().length > 0 && items.length > 0 && !createOrder.isPending;

  function bump(id: number, delta: number) {
    setQty((cur) => ({ ...cur, [id]: Math.max(0, (cur[id] ?? 0) + delta) }));
  }

  async function submit() {
    await createOrder.mutateAsync({ customerName, modality, items });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/20 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Nuevo pedido</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="customer">Cliente</Label>
            <Input
              id="customer"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Nombre del cliente"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Modalidad</Label>
            <div className="flex gap-2">
              {MODALITIES.map((m) => (
                <Button
                  key={m.value}
                  type="button"
                  size="sm"
                  variant={modality === m.value ? 'default' : 'outline'}
                  onClick={() => setModality(m.value)}
                >
                  {m.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Productos</Label>
            <div className="flex max-h-56 flex-col gap-1 overflow-auto">
              {products?.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                >
                  <div className="text-sm">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-muted-foreground">{formatGs(p.priceGs)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" onClick={() => bump(p.id, -1)}>
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-6 text-center text-sm tabular-nums">{qty[p.id] ?? 0}</span>
                    <Button variant="outline" size="icon" onClick={() => bump(p.id, 1)}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
        <CardFooter className="justify-between">
          <span className="text-sm text-muted-foreground">
            Total <span className="text-base font-semibold text-foreground">{formatGs(total)}</span>
          </span>
          <Button disabled={!canSubmit} onClick={submit}>
            {createOrder.isPending ? 'Creando…' : 'Crear pedido'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
