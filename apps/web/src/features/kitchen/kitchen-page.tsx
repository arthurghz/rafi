import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ChefHat, Flame, Inbox, Loader2, UtensilsCrossed, Wifi } from 'lucide-react';
import { getSocket } from '@/lib/socket';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Badge } from '@/components/ui/badge';
import { useKitchenBoard } from './api';
import { KitchenCard } from './kitchen-card';

export function KitchenPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useKitchenBoard();

  useEffect(() => {
    const socket = getSocket();
    const invalidate = () => queryClient.invalidateQueries({ queryKey: ['kitchen'] });
    socket.on('order.created', invalidate);
    socket.on('order.updated', invalidate);
    return () => {
      socket.off('order.created', invalidate);
      socket.off('order.updated', invalidate);
    };
  }, [queryClient]);

  // Stages ordered by position; the next stage is the one with the following position.
  const stages = [...(data?.stages ?? [])].sort((a, b) => a.position - b.position);

  const allOrders = stages.flatMap((stage) => stage.orders);
  const totalOrders = allOrders.length;
  const urgentOrders = allOrders.filter((order) => order.priority >= 2).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cocina"
        description="Tablero de preparación en tiempo real"
        icon={<ChefHat className="h-6 w-6" />}
        actions={
          <Badge variant="success" className="gap-1.5 px-3 py-1">
            <Wifi className="h-3.5 w-3.5" /> En vivo
          </Badge>
        }
      />

      {data && stages.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Pedidos activos" value={totalOrders} icon={<UtensilsCrossed className="h-6 w-6" />} />
          <StatCard label="Etapas" value={stages.length} icon={<ChefHat className="h-6 w-6" />} />
          <StatCard
            label="Urgentes"
            value={urgentOrders}
            icon={<Flame className="h-6 w-6" />}
            accent={
              urgentOrders > 0
                ? 'bg-destructive/10 text-destructive'
                : 'bg-primary/10 text-primary'
            }
            hint={urgentOrders > 0 ? 'Requieren atención' : 'Todo bajo control'}
          />
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-border bg-card p-12 text-muted-foreground shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">Cargando tablero…</span>
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center text-sm font-medium text-destructive">
          No se pudo cargar la cocina.
        </div>
      )}

      {data && stages.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card/50 p-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ChefHat className="h-7 w-7" />
          </span>
          <p className="text-sm font-medium">No hay etapas de preparación configuradas.</p>
          <p className="text-xs text-muted-foreground">
            Configurá las etapas para empezar a recibir pedidos en cocina.
          </p>
        </div>
      )}

      {data && stages.length > 0 && (
        <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-3">
          {stages.map((stage, index) => {
            const nextStage = stages[index + 1] ?? null;
            const stageUrgent = stage.orders.filter((o) => o.priority >= 2).length;
            return (
              <section
                key={stage.id}
                className="flex w-72 shrink-0 flex-col overflow-hidden rounded-xl border border-border border-l-4 border-l-primary bg-card shadow-sm"
              >
                <header className="flex items-center justify-between gap-2 border-b border-border bg-primary/5 px-3 py-2.5">
                  <h2 className="truncate text-sm font-semibold tracking-tight">{stage.name}</h2>
                  <div className="flex items-center gap-1.5">
                    {stageUrgent > 0 && (
                      <Badge variant="urgent" className="gap-1 px-1.5">
                        <Flame className="h-3 w-3" /> {stageUrgent}
                      </Badge>
                    )}
                    <Badge variant="info" className="px-2">
                      {stage.orders.length}
                    </Badge>
                  </div>
                </header>

                <div className="flex flex-1 flex-col gap-3 bg-muted/30 p-3">
                  {stage.orders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-8 text-center">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
                        <Inbox className="h-4 w-4" />
                      </span>
                      <p className="text-xs text-muted-foreground">Sin pedidos</p>
                    </div>
                  ) : (
                    stage.orders.map((order) => (
                      <KitchenCard
                        key={order.id}
                        order={order}
                        nextStageId={nextStage ? nextStage.id : null}
                      />
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
