import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, MapPin, Navigation, Package, Phone, Radio } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatGs } from '@/lib/format';
import { useMarkDelivered, useMyDeliveries, usePostLocation } from './driver-api';

export function MyDeliveriesPage() {
  const { data: orders, isLoading } = useMyDeliveries();
  const postLocation = usePostLocation();
  const markDelivered = useMarkDelivered();
  const [sharing, setSharing] = useState(false);
  const [lastFix, setLastFix] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);

  useEffect(() => {
    if (!sharing || !('geolocation' in navigator)) return;
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        postLocation.mutate({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setLastFix(new Date().toLocaleTimeString('es-PY'));
      },
      () => setSharing(false),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    return () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharing]);

  const list = orders ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Navigation className="h-5 w-5" />}
        title="Mis entregas"
        description="Tus pedidos asignados y tu ubicación en vivo"
        actions={
          <Button
            variant={sharing ? 'destructive' : 'default'}
            size="sm"
            onClick={() => setSharing((v) => !v)}
          >
            <Radio className={sharing ? 'h-4 w-4 animate-pulse' : 'h-4 w-4'} />
            {sharing ? 'Dejar de compartir' : 'Compartir ubicación'}
          </Button>
        }
      />

      {sharing && (
        <div className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/5 px-4 py-2.5 text-sm text-success">
          <Radio className="h-4 w-4 animate-pulse" />
          Compartiendo tu ubicación en tiempo real{lastFix ? ` · último envío ${lastFix}` : '…'}
        </div>
      )}

      {isLoading && <p className="text-muted-foreground">Cargando entregas…</p>}

      {!isLoading && list.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card/40 p-12 text-center text-muted-foreground">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Package className="h-7 w-7" />
          </span>
          No tenés entregas asignadas por ahora.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {list.map((o) => (
          <Card key={o.id} className="transition-shadow hover:shadow-md">
            <CardContent className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                      #{o.code}
                    </span>
                    <span className="font-semibold">{o.customerName}</span>
                  </div>
                  {o.phone && (
                    <span className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <Phone className="h-3.5 w-3.5" /> {o.phone}
                    </span>
                  )}
                </div>
                {o.priority >= 2 && <Badge variant="urgent">Urgente</Badge>}
              </div>

              <ul className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                {o.items.map((it) => (
                  <li key={it.id}>
                    {it.quantity}× {it.label}
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-lg font-semibold">{formatGs(o.totalGs)}</span>
                <Button
                  size="sm"
                  variant="default"
                  disabled={markDelivered.isPending}
                  onClick={() => markDelivered.mutate(o.id)}
                >
                  <CheckCircle2 className="h-4 w-4" /> Marcar entregado
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
