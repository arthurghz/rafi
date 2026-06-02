import { Link } from 'react-router-dom';
import { BarChart3, ChefHat, ClipboardList, Package, Plus, Receipt, Truck } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatGs } from '@/lib/format';
import { useAuth } from '@/app/auth';
import { useDailySales, useTopProducts } from './api';

const MOD_LABEL: Record<string, string> = {
  DELIVERY: 'Delivery',
  PICKUP: 'Retiro',
  DINE_IN: 'En local',
};

const QUICK = [
  { to: '/pedidos', label: 'Nuevo pedido', icon: Plus, primary: true },
  { to: '/cocina', label: 'Cocina', icon: ChefHat },
  { to: '/delivery', label: 'Envíos', icon: Truck },
  { to: '/reportes', label: 'Reportes', icon: BarChart3 },
];

export function DashboardPage() {
  const { user } = useAuth();
  const sales = useDailySales();
  const top = useTopProducts();

  const s = sales.data;
  const ticket = s && s.orderCount > 0 ? Math.round(s.totalGs / s.orderCount) : 0;
  const products = top.data ?? [];
  const productsSold = products.reduce((a, p) => a + p.quantity, 0);
  const maxModality = Math.max(1, ...(s?.byModality.map((m) => m.totalGs) ?? [1]));
  const firstName = user?.name?.split(' ')[0] ?? '';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={`Hola, ${firstName} 👋`} description="Resumen de la jornada de hoy" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Ventas de hoy" value={formatGs(s?.totalGs ?? 0)} icon={<Receipt className="h-6 w-6" />} />
        <StatCard
          label="Pedidos de hoy"
          value={s?.orderCount ?? 0}
          icon={<ClipboardList className="h-6 w-6" />}
          accent="bg-success/10 text-success"
        />
        <StatCard label="Ticket promedio" value={formatGs(ticket)} icon={<BarChart3 className="h-6 w-6" />} />
        <StatCard
          label="Productos vendidos"
          value={productsSold}
          icon={<Package className="h-6 w-6" />}
          accent="bg-accent text-accent-foreground"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <Link
            key={q.to}
            to={q.to}
            className={cn(buttonVariants({ variant: q.primary ? 'default' : 'outline', size: 'sm' }))}
          >
            <q.icon className="h-4 w-4" /> {q.label}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ventas por modalidad</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {s && s.byModality.length > 0 ? (
              s.byModality.map((m) => (
                <div key={m.modality} className="flex flex-col gap-1">
                  <div className="flex justify-between text-sm">
                    <span>
                      {MOD_LABEL[m.modality] ?? m.modality}{' '}
                      <span className="text-muted-foreground">· {m.count}</span>
                    </span>
                    <span className="font-medium">{formatGs(m.totalGs)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.round((m.totalGs / maxModality) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">Todavía no hay ventas hoy.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Productos más vendidos</CardTitle>
          </CardHeader>
          <CardContent>
            {products.length > 0 ? (
              <ul className="flex flex-col gap-2.5">
                {products.slice(0, 6).map((p, i) => (
                  <li key={`${p.productId}-${p.name}`} className="flex items-center gap-3 text-sm">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                      {i + 1}
                    </span>
                    <span className="flex-1 truncate">{p.name}</span>
                    <span className="text-muted-foreground">{p.quantity}u</span>
                    <span className="w-24 text-right font-medium">{formatGs(p.totalGs)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Todavía no hay productos vendidos hoy.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
