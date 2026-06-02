import type { ReactNode } from 'react';
import { Card, CardContent } from './card';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  icon,
  hint,
  accent = 'bg-primary/10 text-primary',
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  hint?: string;
  accent?: string;
}) {
  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardContent className="flex items-center gap-4 p-5">
        <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', accent)}>
          {icon}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm text-muted-foreground">{label}</span>
          <span className="text-2xl font-semibold tracking-tight">{value}</span>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
