import { ArrowRight, Flame } from 'lucide-react';
import type { OrderDto } from '@rafi/contracts';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatGs } from '@/lib/format';
import { useSetStage } from './api';

export function KitchenCard({ order, nextStageId }: { order: OrderDto; nextStageId: number | null }) {
  const setStage = useSetStage();
  const urgent = order.priority >= 2;
  const isLast = nextStageId === null;

  return (
    <Card
      className={cn(
        'transition-shadow hover:shadow-md',
        urgent && 'border-destructive/50 ring-1 ring-destructive/20',
      )}
    >
      <CardContent className="flex flex-col gap-2.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-bold text-primary">
                #{order.code}
              </span>
              <span className="truncate text-sm font-medium">{order.customerName}</span>
            </div>
            {urgent && (
              <Badge variant="urgent" className="mt-1.5 gap-1">
                <Flame className="h-3 w-3" /> Urgente
              </Badge>
            )}
          </div>
          <span className="whitespace-nowrap text-sm font-semibold text-foreground">
            {formatGs(order.totalGs)}
          </span>
        </div>

        <ul className="flex flex-col gap-0.5 border-t border-dashed border-border pt-2 text-sm text-muted-foreground">
          {order.items.map((it) => (
            <li key={it.id} className="flex items-baseline gap-1.5 truncate">
              <span className="font-semibold text-foreground">{it.quantity}×</span>
              <span className="truncate">{it.label}</span>
            </li>
          ))}
        </ul>

        <Button
          variant={isLast ? 'outline' : 'default'}
          size="sm"
          className="mt-0.5 w-full"
          disabled={isLast || setStage.isPending}
          onClick={() => {
            if (nextStageId !== null) setStage.mutate({ id: order.id, prepStageId: nextStageId });
          }}
        >
          {isLast ? 'Etapa final' : 'Avanzar'}
          {!isLast && <ArrowRight className="h-4 w-4" />}
        </Button>
      </CardContent>
    </Card>
  );
}
