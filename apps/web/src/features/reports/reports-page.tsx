import { useState } from 'react';
import {
  BarChart3,
  Calendar,
  PackageSearch,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { formatGs } from '@/lib/format';
import { useDailySales, useTopProducts } from './api';

const MODALITY_LABEL: Record<string, string> = {
  DELIVERY: 'Delivery',
  PICKUP: 'Retiro',
  DINE_IN: 'En local',
};

const modalityLabel = (m: string) => MODALITY_LABEL[m] ?? m;

function todayIso(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </span>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

export function ReportsPage() {
  const [date, setDate] = useState(todayIso);
  const sales = useDailySales(date);
  const products = useTopProducts(date);

  const s = sales.data;
  const ticket = s && s.orderCount > 0 ? Math.round(s.totalGs / s.orderCount) : 0;
  const maxModality = Math.max(1, ...(s?.byModality.map((m) => m.totalGs) ?? [1]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reportes"
        description="Resumen de ventas y productos del día seleccionado"
        icon={<BarChart3 className="h-6 w-6" />}
        actions={
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="report-date" className="sr-only">
              Fecha
            </Label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="report-date"
                type="date"
                value={date}
                max={todayIso()}
                onChange={(e) => setDate(e.target.value)}
                className="w-48 pl-9"
              />
            </div>
          </div>
        }
      />

      {sales.isError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive">
          No se pudo cargar el resumen de ventas.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Pedidos"
          value={sales.isLoading ? '—' : (s?.orderCount ?? 0)}
          icon={<Receipt className="h-6 w-6" />}
        />
        <StatCard
          label="Ventas"
          value={sales.isLoading ? '—' : formatGs(s?.totalGs ?? 0)}
          icon={<Wallet className="h-6 w-6" />}
          accent="bg-success/10 text-success"
        />
        <StatCard
          label="Ticket promedio"
          value={sales.isLoading ? '—' : formatGs(ticket)}
          icon={<TrendingUp className="h-6 w-6" />}
          accent="bg-accent text-accent-foreground"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Ventas por modalidad</CardTitle>
            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {sales.isLoading && (
              <div className="flex flex-col gap-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex flex-col gap-2">
                    <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
                    <div className="h-2.5 w-full animate-pulse rounded-full bg-muted" />
                  </div>
                ))}
              </div>
            )}

            {!sales.isLoading && (s?.byModality.length ?? 0) === 0 && (
              <EmptyState
                icon={<ShoppingBag className="h-6 w-6" />}
                message="Sin ventas en esta fecha."
              />
            )}

            {!sales.isLoading &&
              s?.byModality.map((m) => (
                <div key={m.modality} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 font-medium">
                      {modalityLabel(m.modality)}
                      <Badge variant="neutral" className="tabular-nums">
                        {m.count}
                      </Badge>
                    </span>
                    <span className="font-semibold tabular-nums">{formatGs(m.totalGs)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${Math.round((m.totalGs / maxModality) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>

        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Productos más vendidos</CardTitle>
            <PackageSearch className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {products.isLoading && (
              <ul className="flex flex-col gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <li key={i} className="flex items-center gap-3">
                    <div className="h-7 w-7 shrink-0 animate-pulse rounded-lg bg-muted" />
                    <div className="h-3.5 flex-1 animate-pulse rounded bg-muted" />
                    <div className="h-3.5 w-20 animate-pulse rounded bg-muted" />
                  </li>
                ))}
              </ul>
            )}

            {products.isError && (
              <p className="text-sm font-medium text-destructive">
                No se pudieron cargar los productos vendidos.
              </p>
            )}

            {!products.isLoading && !products.isError && products.data?.length === 0 && (
              <EmptyState
                icon={<PackageSearch className="h-6 w-6" />}
                message="Sin productos vendidos en esta fecha."
              />
            )}

            {!products.isLoading && !products.isError && (products.data?.length ?? 0) > 0 && (
              <ul className="flex flex-col">
                {products.data?.map((p, i) => (
                  <li
                    key={p.productId ?? `row-${i}`}
                    className="flex items-center gap-3 border-b border-border py-2.5 text-sm last:border-0"
                  >
                    <span
                      className={
                        i < 3
                          ? 'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground'
                          : 'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary'
                      }
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {p.quantity}u
                    </span>
                    <span className="w-24 shrink-0 text-right font-semibold tabular-nums">
                      {formatGs(p.totalGs)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
