import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function HeroSection() {
  return (
    <section
      id="inicio"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden py-24 md:py-36"
    >
      {/* Background: a wall of faint ghosted dashboard cards */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-0 overflow-hidden"
      >
        <div className="absolute inset-0 grid grid-cols-2 content-start gap-4 p-6 opacity-40 grayscale sm:grid-cols-3 lg:grid-cols-4 lg:gap-5 lg:p-10">
          {/* KPI tile — Ventas */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Ventas
            </p>
            <p className="mt-2 text-2xl font-semibold text-foreground">₲ 47.000</p>
            <p className="mt-1 text-xs text-muted-foreground">+12,4% vs. ayer</p>
          </div>

          {/* KPI tile — Pedidos hoy */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Pedidos hoy
            </p>
            <p className="mt-2 text-2xl font-semibold text-foreground">128</p>
            <p className="mt-1 text-xs text-muted-foreground">38 en cocina</p>
          </div>

          {/* Donut — cumplimiento */}
          <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4">
            <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                className="stroke-border"
                strokeWidth="3"
              />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                className="stroke-muted-foreground"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="76 100"
                pathLength={100}
              />
            </svg>
            <div>
              <p className="text-2xl font-semibold text-foreground">78%</p>
              <p className="text-xs text-muted-foreground">A tiempo</p>
            </div>
          </div>

          {/* KPI tile — Ticket promedio */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Ticket promedio
            </p>
            <p className="mt-2 text-2xl font-semibold text-foreground">₲ 36.500</p>
            <p className="mt-1 text-xs text-muted-foreground">Últimos 7 días</p>
          </div>

          {/* Bar chart — Pedidos por día */}
          <div className="col-span-2 rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Pedidos por día</p>
            <div className="mt-4 flex h-24 items-end gap-2">
              {[42, 64, 38, 80, 56, 92, 70].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t bg-muted-foreground/50"
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
              <span>Lun</span>
              <span>Mar</span>
              <span>Mié</span>
              <span>Jue</span>
              <span>Vie</span>
              <span>Sáb</span>
              <span>Dom</span>
            </div>
          </div>

          {/* Ventas por zona */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Ventas por zona</p>
            <ul className="mt-3 space-y-3">
              {[
                { zona: 'Centro', pct: 42 },
                { zona: 'Villa Morra', pct: 31 },
                { zona: 'Carmelitas', pct: 18 },
                { zona: 'Recoleta', pct: 9 },
              ].map((row) => (
                <li key={row.zona}>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{row.zona}</span>
                    <span>{row.pct}%</span>
                  </div>
                  <div className="mt-1 h-1 rounded-full bg-border">
                    <div
                      className="h-1 rounded-full bg-muted-foreground/60"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Line chart — Ingresos */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Ingresos</p>
            <p className="mt-1 text-lg font-semibold text-foreground">₲ 6.4M</p>
            <svg viewBox="0 0 100 40" className="mt-2 h-16 w-full" preserveAspectRatio="none">
              <polyline
                points="0,32 14,26 28,30 42,18 56,22 70,12 84,16 100,6"
                fill="none"
                className="stroke-muted-foreground/70"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          {/* Status tile — Cocina */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Tiempo en cocina
            </p>
            <p className="mt-2 text-2xl font-semibold text-foreground">12 min</p>
            <span className="mt-2 inline-block rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
              Dentro del objetivo
            </span>
          </div>

          {/* KPI tile — Delivery activos */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Delivery activos
            </p>
            <p className="mt-2 text-2xl font-semibold text-foreground">7</p>
            <p className="mt-1 text-xs text-muted-foreground">3 zonas en ruta</p>
          </div>

          {/* KPI tile — Clientes */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Clientes nuevos
            </p>
            <p className="mt-2 text-2xl font-semibold text-foreground">24</p>
            <p className="mt-1 text-xs text-muted-foreground">Este mes</p>
          </div>

          {/* Bar chart — Top productos */}
          <div className="col-span-2 rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-medium text-muted-foreground">Top productos</p>
            <ul className="mt-3 space-y-2">
              {[
                { nombre: 'Lomito completo', pct: 90 },
                { nombre: 'Milanesa napolitana', pct: 72 },
                { nombre: 'Empanadas (x6)', pct: 54 },
              ].map((p) => (
                <li key={p.nombre} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 truncate text-xs text-muted-foreground">
                    {p.nombre}
                  </span>
                  <div className="h-2 flex-1 rounded-full bg-border">
                    <div
                      className="h-2 rounded-full bg-muted-foreground/55"
                      style={{ width: `${p.pct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Donut — pagos */}
          <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4">
            <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                className="stroke-border"
                strokeWidth="3"
              />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                className="stroke-muted-foreground"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="61 100"
                pathLength={100}
              />
            </svg>
            <div>
              <p className="text-2xl font-semibold text-foreground">61%</p>
              <p className="text-xs text-muted-foreground">Pagos QR</p>
            </div>
          </div>
        </div>

        {/* White gradient masks — keep the left side clean */}
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
      </div>

      {/* Foreground copy */}
      <div className="relative z-10 mx-auto max-w-7xl px-6">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Plataforma de gestión gastronómica
          </p>

          <h1
            id="hero-heading"
            className="mt-5 text-4xl font-semibold tracking-tight text-foreground md:text-6xl"
          >
            Tu restaurante,
            <br />
            sincronizado en tiempo real.
          </h1>

          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            rafi reúne pedidos, cocina y delivery con zonas en una sola plataforma.
            Tu equipo trabaja con la misma información al instante, sin caos ni
            planillas sueltas, desde el mostrador hasta la puerta del cliente.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/login"
              className={cn(buttonVariants({ size: 'lg' }), 'w-full sm:w-auto')}
            >
              Empezá gratis
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="#como-funciona"
              className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full sm:w-auto')}
            >
              Ver cómo funciona
            </Link>
          </div>

          <p className="mt-5 text-sm">
            <Link to="/login" className="font-medium text-primary hover:underline">
              3 meses de prueba gratis.
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
