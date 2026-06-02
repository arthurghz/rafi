import { useState } from 'react';
import {
  ClipboardList,
  Flame,
  Inbox,
  Plus,
  RefreshCw,
  Truck,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Button } from '@/components/ui/button';
import { formatGs } from '@/lib/format';
import { useOrders } from './api';
import { OrderCard } from './order-card';
import { CreateOrderDialog } from './create-order-dialog';

export function OrdersPage() {
  const { data, isLoading, isError, refetch, isFetching } = useOrders();
  const [creating, setCreating] = useState(false);

  const orders = data?.data ?? [];
  const activeCount = orders.filter((o) => o.state !== 'FINALIZADO').length;
  const urgentCount = orders.filter((o) => o.priority >= 2).length;
  const activeTotal = orders
    .filter((o) => o.state !== 'FINALIZADO')
    .reduce((sum, o) => sum + o.totalGs, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<ClipboardList className="h-5 w-5" />}
        title="Pedidos"
        description="Seguimiento de pedidos sincronizado en tiempo real"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Actualizar
            </Button>
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Nuevo pedido
            </Button>
          </>
        }
      />

      {!isLoading && !isError && orders.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Pedidos activos"
            value={activeCount}
            icon={<Truck className="h-6 w-6" />}
            hint="Vigentes y en tránsito"
          />
          <StatCard
            label="Urgentes"
            value={urgentCount}
            icon={<Flame className="h-6 w-6" />}
            accent="bg-destructive/10 text-destructive"
            hint="Prioridad alta"
          />
          <StatCard
            label="Total en curso"
            value={formatGs(activeTotal)}
            icon={<Wallet className="h-6 w-6" />}
            hint="Pedidos sin finalizar"
          />
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card py-16 text-muted-foreground">
          <RefreshCw className="h-4 w-4 animate-spin" /> Cargando pedidos…
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-center font-medium text-destructive">
          No se pudieron cargar los pedidos.
        </div>
      )}

      {!isLoading && !isError && orders.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border bg-card/40 p-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Inbox className="h-7 w-7" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-base font-semibold">Todavía no hay pedidos</p>
            <p className="text-sm text-muted-foreground">
              Creá el primer pedido y aparecerá acá en tiempo real.
            </p>
          </div>
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Nuevo pedido
          </Button>
        </div>
      )}

      {!isLoading && !isError && orders.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}

      {creating && <CreateOrderDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
