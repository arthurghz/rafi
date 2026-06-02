import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MapPin, Navigation, Radio, User } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatGs } from '@/lib/format';
import { getSocket } from '@/lib/socket';
import { useAssignDriver, useDeliveryOrders, useDriverLocations, useDrivers } from './driver-api';

function mapSrc(lat: number, lon: number) {
  const d = 0.01;
  const bbox = `${lon - d}%2C${lat - d}%2C${lon + d}%2C${lat + d}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
}

export function DispatchPage() {
  const qc = useQueryClient();
  const { data: orders } = useDeliveryOrders();
  const { data: drivers } = useDrivers();
  const { data: locations } = useDriverLocations();
  const assign = useAssignDriver();
  const [selected, setSelected] = useState<number | null>(null);

  // Live driver positions.
  useEffect(() => {
    const socket = getSocket();
    const onMove = () => qc.invalidateQueries({ queryKey: ['delivery', 'locations'] });
    socket.on('driver.location', onMove);
    return () => {
      socket.off('driver.location', onMove);
    };
  }, [qc]);

  const locs = locations ?? [];
  const driverList = drivers ?? [];
  const orderList = orders ?? [];
  const driverName = (id: number | null | undefined) =>
    driverList.find((d) => d.id === id)?.name ?? null;
  const current = locs.find((l) => l.driverId === selected) ?? locs[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Navigation className="h-5 w-5" />}
        title="Repartos"
        description="Asigná repartidores y seguí su ubicación en tiempo real"
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Live drivers + map */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-success" /> Repartidores en vivo
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {locs.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Ningún repartidor está compartiendo ubicación todavía.
              </p>
            )}
            {locs.map((l) => (
              <button
                key={l.driverId}
                onClick={() => setSelected(l.driverId)}
                className={cn(
                  'flex items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                  (current?.driverId ?? null) === l.driverId
                    ? 'border-primary/40 bg-primary/5'
                    : 'border-border hover:bg-muted',
                )}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <User className="h-4 w-4" />
                </span>
                <span className="flex-1">
                  <span className="font-medium">{l.driverName}</span>
                  <span className="block text-xs text-muted-foreground">
                    {l.lat.toFixed(4)}, {l.lon.toFixed(4)} · {new Date(l.updatedAt).toLocaleTimeString('es-PY')}
                  </span>
                </span>
                <MapPin className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}

            {current && (
              <iframe
                key={`${current.driverId}-${current.updatedAt}`}
                title="Mapa de repartidor"
                className="mt-1 h-72 w-full rounded-lg border border-border"
                src={mapSrc(current.lat, current.lon)}
              />
            )}
          </CardContent>
        </Card>

        {/* Delivery orders + assignment */}
        <Card>
          <CardHeader>
            <CardTitle>Pedidos para reparto</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {orderList.length === 0 && (
              <p className="text-sm text-muted-foreground">No hay pedidos de delivery activos.</p>
            )}
            {orderList.map((o) => (
              <div
                key={o.id}
                className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                      #{o.code}
                    </span>
                    <span className="truncate font-medium">{o.customerName}</span>
                    {o.priority >= 2 && <Badge variant="urgent">Urgente</Badge>}
                  </div>
                  <span className="text-sm text-muted-foreground">{formatGs(o.totalGs)}</span>
                </div>
                <select
                  value={o.assignedToId ?? ''}
                  disabled={assign.isPending}
                  onChange={(e) =>
                    assign.mutate({
                      id: o.id,
                      driverId: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="h-9 rounded-md border border-input bg-card px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Sin asignar</option>
                  {driverList.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
