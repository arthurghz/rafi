import { ArrowUpRight, ChefHat, Truck, Zap } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Feature = {
  icon: typeof Zap;
  label: string;
  description: string;
};

const FEATURES: Feature[] = [
  {
    icon: Zap,
    label: 'Sincronización en tiempo real',
    description:
      'Cada pedido y cambio de estado se refleja al instante en mostrador, cocina y reparto.',
  },
  {
    icon: ChefHat,
    label: 'Tablero de cocina (KDS)',
    description:
      'Comandas organizadas por etapa de preparación, sin papeles ni avisos a viva voz.',
  },
  {
    icon: Truck,
    label: 'Zonas de entrega con costo automático',
    description:
      'Definí zonas en el mapa y el costo de delivery se calcula solo según la dirección.',
  },
];

const TABS = ['Panel', 'Pedidos', 'Cocina', 'Reportes'];

type Kpi = { label: string; value: string; trend: string };

const KPIS: Kpi[] = [
  { label: 'Pedidos hoy', value: '128', trend: '+12%' },
  { label: 'Ventas', value: '₲ 4,6M', trend: '+8%' },
  { label: 'Ticket', value: '₲ 36.500', trend: '+3%' },
  { label: 'Aprobación', value: '96%', trend: '+2%' },
];

const SALES_BY_DAY = [
  { label: 'Lun', height: 42 },
  { label: 'Mar', height: 58 },
  { label: 'Mié', height: 50 },
  { label: 'Jue', height: 72 },
  { label: 'Vie', height: 88 },
  { label: 'Sáb', height: 100 },
  { label: 'Dom', height: 64 },
];

const ORDERS_BY_HOUR = [
  { label: '11', height: 30 },
  { label: '13', height: 76 },
  { label: '15', height: 44 },
  { label: '17', height: 38 },
  { label: '19', height: 68 },
  { label: '21', height: 92 },
];

type OrderRow = {
  code: string;
  client: string;
  mode: string;
  total: string;
  status: { label: string; variant: 'success' | 'info' | 'urgent' };
};

const ORDERS: OrderRow[] = [
  {
    code: '#1042',
    client: 'María González',
    mode: 'Delivery',
    total: '₲ 78.000',
    status: { label: 'Entregado', variant: 'success' },
  },
  {
    code: '#1043',
    client: 'Carlos Duarte',
    mode: 'Mostrador',
    total: '₲ 42.500',
    status: { label: 'Vigente', variant: 'info' },
  },
  {
    code: '#1044',
    client: 'Lucía Benítez',
    mode: 'Mesa 7',
    total: '₲ 36.000',
    status: { label: 'Urgente', variant: 'urgent' },
  },
];

export function RealtimeSection() {
  return (
    <section id="como-funciona" className="border-b border-border bg-background py-20 md:py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-6 lg:grid-cols-2 lg:gap-20">
        {/* Left: copy + feature bullets */}
        <div>
          <span className="text-sm font-medium text-primary">Cómo funciona</span>

          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Procesos que tardaban horas, en segundos.
          </h2>

          <p className="mt-5 max-w-prose text-base text-muted-foreground sm:text-lg">
            rafi conecta mostrador, cocina y reparto en una sola plataforma viva. Lo que antes
            pasaba por papeles, llamadas y planillas, ahora ocurre solo y al instante.
          </p>

          <ul className="mt-10 space-y-7">
            {FEATURES.map(({ icon: Icon, label, description }) => (
              <li key={label} className="flex items-start gap-4">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg border border-primary/20 bg-primary/10">
                  <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-base font-semibold text-foreground">{label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: dashboard mockup */}
        <Card
          className="overflow-hidden p-0 shadow-lg"
          role="img"
          aria-label="Panel de rafi con pedidos, ventas y últimos pedidos en tiempo real"
        >
          {/* Window chrome */}
          <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
            <span className="h-2.5 w-2.5 rounded-full bg-border" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" aria-hidden="true" />
            <span className="ml-3 text-xs font-medium text-muted-foreground">rafi · Panel</span>
            <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
              </span>
              En vivo
            </span>
          </div>

          {/* Tab row */}
          <div className="flex items-center gap-1 border-b border-border px-4 pt-3">
            {TABS.map((tab, i) => (
              <span
                key={tab}
                className={cn(
                  'rounded-t-md px-3 py-2 text-sm',
                  i === 0
                    ? 'border-b-2 border-primary font-medium text-primary'
                    : 'text-muted-foreground',
                )}
              >
                {tab}
              </span>
            ))}
          </div>

          <div className="space-y-5 p-4 sm:p-5">
            {/* KPI tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {KPIS.map((kpi) => (
                <div key={kpi.label} className="rounded-lg border border-border bg-card p-3">
                  <p className="truncate text-[11px] text-muted-foreground">{kpi.label}</p>
                  <p className="mt-1 text-lg font-semibold tracking-tight text-foreground">
                    {kpi.value}
                  </p>
                  <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-success">
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    {kpi.trend}
                  </span>
                </div>
              ))}
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-xs font-medium text-foreground">Ventas por día</p>
                <div className="mt-3 flex h-24 items-end gap-1.5">
                  {SALES_BY_DAY.map((bar) => (
                    <div key={bar.label} className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-sm bg-primary/80"
                          style={{ height: `${bar.height}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="text-[9px] text-muted-foreground">{bar.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-3">
                <p className="text-xs font-medium text-foreground">Pedidos por hora</p>
                <div className="mt-3 flex h-24 items-end gap-1.5">
                  {ORDERS_BY_HOUR.map((bar) => (
                    <div key={bar.label} className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-sm bg-primary/30"
                          style={{ height: `${bar.height}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="text-[9px] text-muted-foreground">{bar.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Orders table */}
            <div className="rounded-lg border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
                <p className="text-xs font-medium text-foreground">Últimos pedidos</p>
                <span className="text-[11px] text-muted-foreground">Hoy</span>
              </div>
              <div className="divide-y divide-border">
                {ORDERS.map((order) => (
                  <div
                    key={order.code}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground">{order.code}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {order.client} · {order.mode}
                      </p>
                    </div>
                    <span className="text-right text-xs font-medium tabular-nums text-foreground">
                      {order.total}
                    </span>
                    <Badge variant={order.status.variant}>{order.status.label}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </section>
  );
}
