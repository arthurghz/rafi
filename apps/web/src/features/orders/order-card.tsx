import { ChevronRight, Flame, User } from 'lucide-react';
import type { OrderDto } from '@rafi/contracts';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatGs } from '@/lib/format';
import { useSetPriority, useSetState } from './api';

const MODALITY_LABEL: Record<OrderDto['modality'], string> = {
  DELIVERY: 'Delivery',
  PICKUP: 'Retiro',
  DINE_IN: 'En local',
};

const STATE_LABEL: Record<OrderDto['state'], string> = {
  VIGENTE: 'Vigente',
  EN_TRANSITO: 'En tránsito',
  FINALIZADO: 'Finalizado',
};

const NEXT_STATE: Partial<Record<OrderDto['state'], OrderDto['state']>> = {
  VIGENTE: 'EN_TRANSITO',
  EN_TRANSITO: 'FINALIZADO',
};

// Left accent colour by state — green when finalised, neutral while in progress.
// Urgent orders override everything with the destructive red.
const ACCENT: Record<OrderDto['state'], string> = {
  VIGENTE: 'bg-primary',
  EN_TRANSITO: 'bg-primary',
  FINALIZADO: 'bg-success',
};

export function OrderCard({ order }: { order: OrderDto }) {
  const setPriority = useSetPriority();
  const setState = useSetState();
  const urgent = order.priority >= 2;
  const next = NEXT_STATE[order.state];

  return (
    <Card
      className={cn(
        'relative overflow-hidden transition-shadow hover:shadow-md',
        urgent && 'border-destructive/40',
      )}
    >
      {/* Colored left accent strip */}
      <span
        className={cn('absolute inset-y-0 left-0 w-1.5', urgent ? 'bg-destructive' : ACCENT[order.state])}
        aria-hidden
      />

      <CardContent className="flex flex-col gap-3 p-4 pl-5 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-primary">
                #{order.code}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 truncate font-semibold">
                <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{order.customerName}</span>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="neutral">{MODALITY_LABEL[order.modality]}</Badge>
              <Badge variant={order.state === 'FINALIZADO' ? 'success' : 'info'}>
                {STATE_LABEL[order.state]}
              </Badge>
              {urgent && (
                <Badge variant="urgent" className="gap-1">
                  <Flame className="h-3 w-3" /> Urgente
                </Badge>
              )}
            </div>
          </div>
        </div>

        <ul className="flex flex-col gap-1 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          {order.items.map((it) => (
            <li key={it.id} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                <span className="font-medium tabular-nums text-foreground">{it.quantity}×</span>{' '}
                <span className="text-muted-foreground">{it.label}</span>
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{formatGs(it.priceGs)}</span>
            </li>
          ))}
        </ul>

        <div className="flex items-baseline justify-between border-t border-border pt-3">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Total</span>
          <span className="text-xl font-semibold tabular-nums tracking-tight">{formatGs(order.totalGs)}</span>
        </div>
      </CardContent>

      <CardFooter className="gap-2 px-5 pb-4">
        <Button
          variant={urgent ? 'destructive' : 'outline'}
          size="sm"
          disabled={setPriority.isPending}
          onClick={() => setPriority.mutate({ id: order.id, priority: urgent ? 1 : 2 })}
        >
          <Flame className="h-4 w-4" /> {urgent ? 'Quitar urgencia' : 'Marcar urgente'}
        </Button>
        {next && (
          <Button
            variant="default"
            size="sm"
            className="ml-auto"
            disabled={setState.isPending}
            onClick={() => setState.mutate({ id: order.id, state: next })}
          >
            {STATE_LABEL[next]} <ChevronRight className="h-4 w-4" />
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
