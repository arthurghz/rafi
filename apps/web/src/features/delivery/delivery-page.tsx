import { useState } from 'react';
import { MapPin, Search, Truck, CheckCircle2, XCircle, MapPinned, Map } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatGs } from '@/lib/format';
import { useQuoteByAddress, useZones } from './api';

// Dirección de referencia por defecto (editable). Cae dentro de la zona "Centro" del seed.
const REFERENCE_ADDRESS = 'Palacio de los López, Asunción, Paraguay';

const ZONE_CHIP_ACCENTS = [
  'bg-primary/10 text-primary',
  'bg-success/15 text-success',
  'bg-amber-100 text-amber-700',
  'bg-sky-100 text-sky-700',
  'bg-rose-100 text-rose-700',
  'bg-indigo-100 text-indigo-700',
];

export function DeliveryPage() {
  const { data: zones, isLoading, isError } = useZones();
  const quote = useQuoteByAddress();
  const [address, setAddress] = useState(REFERENCE_ADDRESS);

  const result = quote.data;

  function cotizar() {
    const value = address.trim();
    if (value) quote.mutate(value);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<Truck className="h-5 w-5" />}
        title="Envíos"
        description="Cotizá el costo de delivery por dirección y consultá las zonas con cobertura."
      />

      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border bg-muted/30 p-5">
          <CardTitle className="flex items-center gap-2.5 text-base">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MapPin className="h-5 w-5" />
            </span>
            Cotizador de envío
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="address">Dirección del cliente</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative sm:flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && cotizar()}
                  placeholder="Ej. Av. Mariscal López 1234, Asunción"
                  className="pl-9"
                />
              </div>
              <Button onClick={cotizar} disabled={quote.isPending}>
                <Search className="h-4 w-4" />
                {quote.isPending ? 'Buscando…' : 'Cotizar'}
              </Button>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPinned className="h-3.5 w-3.5 shrink-0" />
              Geocodificación por OpenStreetMap · Referencia: {REFERENCE_ADDRESS}
            </p>
          </div>

          {quote.isError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive">
              <XCircle className="h-4 w-4 shrink-0" />
              No se pudo cotizar el envío. Intentá de nuevo.
            </div>
          )}

          {result && !result.found && (
            <div className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <XCircle className="h-5 w-5" />
              </span>
              <div>
                <p className="font-medium text-destructive">Dirección no encontrada</p>
                <p className="text-sm text-destructive/80">
                  No pudimos ubicar esa dirección. Probá con más detalle (calle, número, ciudad).
                </p>
              </div>
            </div>
          )}

          {result && result.found && result.covered && (
            <div className="rounded-xl border border-success/40 bg-success/5 p-4">
              <div className="flex items-start gap-2 text-sm text-foreground/80">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>{result.resolvedAddress}</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-3 border-t border-success/30 pt-3">
                <div className="flex flex-col gap-1.5">
                  <Badge variant="success" className="w-fit gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Con cobertura
                  </Badge>
                  <span className="text-sm font-medium text-foreground">
                    Zona {result.zoneName}
                  </span>
                </div>
                <span className="whitespace-nowrap text-2xl font-semibold tracking-tight text-success">
                  {formatGs(result.feeGs ?? 0)}
                </span>
              </div>
            </div>
          )}

          {result && result.found && !result.covered && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4">
              <div className="flex items-start gap-2 text-sm text-foreground/80">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                <span>{result.resolvedAddress}</span>
              </div>
              <div className="mt-3 flex items-start gap-3 border-t border-destructive/30 pt-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                  <XCircle className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-medium text-destructive">Sin cobertura</p>
                  <p className="text-sm text-destructive/80">
                    La dirección está fuera de las zonas de delivery.
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Map className="h-4 w-4" />
          </span>
          <h2 className="text-lg font-semibold tracking-tight">Zonas de cobertura</h2>
          {zones && zones.length > 0 && (
            <Badge variant="neutral">{zones.length}</Badge>
          )}
        </div>

        {isLoading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Card key={i}>
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="h-9 w-9 animate-pulse rounded-lg bg-muted" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                  <div className="h-6 w-1/2 animate-pulse rounded bg-muted" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {isError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive">
            <XCircle className="h-4 w-4 shrink-0" />
            No se pudieron cargar las zonas.
          </div>
        )}

        {zones && zones.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <MapPinned className="h-6 w-6" />
            </span>
            <div>
              <p className="font-medium">No hay zonas configuradas</p>
              <p className="text-sm text-muted-foreground">
                Definí zonas de cobertura para empezar a cotizar envíos.
              </p>
            </div>
          </div>
        )}

        {zones && zones.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {zones.map((zone, i) => (
              <Card key={zone.id} className="transition-shadow hover:shadow-md">
                <CardContent className="flex flex-col gap-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                          ZONE_CHIP_ACCENTS[i % ZONE_CHIP_ACCENTS.length],
                        )}
                      >
                        <MapPin className="h-5 w-5" />
                      </span>
                      <span className="font-medium leading-tight">{zone.name}</span>
                    </div>
                    <Badge variant="info" className="shrink-0">
                      Prioridad {zone.priority}
                    </Badge>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-t border-border pt-3">
                    <span className="text-xs uppercase tracking-wide text-muted-foreground">
                      Costo de envío
                    </span>
                    <span className="text-xl font-semibold tracking-tight">
                      {formatGs(zone.feeGs)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
