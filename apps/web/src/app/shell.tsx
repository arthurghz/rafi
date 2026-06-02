import type { ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Navigation,
  Settings,
  Truck,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from './auth';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { RealtimeBridge } from './realtime-bridge';

const FULL_NAV = [
  { to: '/inicio', label: 'Inicio', icon: LayoutDashboard },
  { to: '/pedidos', label: 'Pedidos', icon: ClipboardList },
  { to: '/cocina', label: 'Cocina', icon: ChefHat },
  { to: '/delivery', label: 'Delivery', icon: Truck },
  { to: '/repartos', label: 'Repartos', icon: Navigation },
  { to: '/menu', label: 'Menú', icon: BookOpen },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/reportes', label: 'Reportes', icon: BarChart3 },
  { to: '/config', label: 'Config', icon: Settings },
];

// Delivery drivers get a focused nav.
const DRIVER_NAV = [{ to: '/mis-entregas', label: 'Mis entregas', icon: Navigation }];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const nav = user?.role === 'DELIVERY' ? DRIVER_NAV : FULL_NAV;
  return (
    <div className="flex min-h-screen bg-muted/30">
      <RealtimeBridge />

      <aside className="sticky top-0 flex h-screen w-16 flex-col border-r border-border bg-card md:w-60">
        <div className="flex h-16 items-center gap-2 border-b border-border px-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <span className="hidden text-lg font-semibold tracking-tight md:inline">rafi</span>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              title={n.label}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )
              }
            >
              <n.icon className="h-5 w-5 shrink-0" />
              <span className="hidden md:inline">{n.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-2">
          <div className="hidden px-3 py-1.5 md:block">
            <div className="truncate text-sm font-medium">{user?.name}</div>
            <div className="text-xs text-muted-foreground">{user?.role}</div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-center md:justify-start"
            onClick={logout}
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden md:inline">Salir</span>
          </Button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col">
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
