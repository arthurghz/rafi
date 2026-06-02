import { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import type { CustomerDto } from '@rafi/contracts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { cn } from '@/lib/utils';
import { useCustomers } from './api';
import { CustomerDialog } from './customer-dialog';

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

export function CustomersPage() {
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<CustomerDto | null>(null);
  const [creating, setCreating] = useState(false);

  // Debounce the search term so we query as the user types, calmly.
  useEffect(() => {
    const id = setTimeout(() => setQuery(term.trim()), 300);
    return () => clearTimeout(id);
  }, [term]);

  const { data, isLoading, isError } = useCustomers(query);

  const withRuc = useMemo(() => (data ?? []).filter((c) => c.ruc).length, [data]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Clientes"
        description="Buscá, registrá y editá tus clientes."
        icon={<Users className="h-5 w-5" />}
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Nuevo cliente
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Clientes registrados"
          value={data ? data.length : '—'}
          icon={<Users className="h-6 w-6" />}
          hint={query ? 'En esta búsqueda' : 'En total'}
        />
        <StatCard
          label="Con RUC cargado"
          value={data ? withRuc : '—'}
          icon={<CreditCard className="h-6 w-6" />}
          hint="Listos para facturar"
        />
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Buscar por nombre, RUC o teléfono…"
          className="pl-9"
        />
      </div>

      {isLoading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando clientes…
        </div>
      )}

      {isError && (
        <Card className="border-destructive/40">
          <CardContent className="p-5 text-sm font-medium text-destructive">
            No se pudieron cargar los clientes.
          </CardContent>
        </Card>
      )}

      {data && data.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-border px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            {query ? <Search className="h-7 w-7" /> : <UserPlus className="h-7 w-7" />}
          </span>
          <div className="flex flex-col gap-1">
            <p className="font-medium">
              {query ? 'Sin resultados' : 'Todavía no hay clientes'}
            </p>
            <p className="max-w-xs text-sm text-muted-foreground">
              {query
                ? 'No hay clientes que coincidan con tu búsqueda.'
                : 'Registrá tu primer cliente para empezar a vender.'}
            </p>
          </div>
          {!query && (
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Nuevo cliente
            </Button>
          )}
        </div>
      )}

      {data && data.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((customer) => (
            <Card
              key={customer.id}
              className="group transition-shadow hover:shadow-md"
            >
              <CardContent className="flex items-start gap-3 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                  {initials(customer.name)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-medium leading-tight">{customer.name}</p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="-mr-1 -mt-1 h-8 w-8 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                      onClick={() => setEditing(customer)}
                      aria-label={`Editar ${customer.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </div>
                  <DetailLine icon={<CreditCard className="h-3.5 w-3.5" />} value={customer.ruc} />
                  <DetailLine icon={<Phone className="h-3.5 w-3.5" />} value={customer.phone} />
                  <DetailLine icon={<MapPin className="h-3.5 w-3.5" />} value={customer.address} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {creating && <CustomerDialog customer={null} onClose={() => setCreating(false)} />}
      {editing && <CustomerDialog customer={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function DetailLine({ icon, value }: { icon: React.ReactNode; value: string | null }) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 text-sm',
        value ? 'text-muted-foreground' : 'text-muted-foreground/50',
      )}
    >
      <span className="shrink-0 text-muted-foreground/70">{icon}</span>
      <span className="truncate">{value ?? '—'}</span>
    </div>
  );
}
