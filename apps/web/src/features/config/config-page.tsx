import { useEffect, useState } from 'react';
import { AlertCircle, Layers, Palette, Save, Settings, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';
import { usePrepStages, useSetTheme, useTheme } from './api';

// Tokens we surface as a simple form. Others from the theme are preserved on save.
const THEME_FIELDS: { key: string; label: string; hint: string }[] = [
  { key: 'primary', label: 'Primario', hint: 'Color de marca e interacciones' },
  { key: 'destructive', label: 'Destructivo', hint: 'Urgencias y eliminaciones' },
  { key: 'success', label: 'Confirmado', hint: 'Estados pagados o completados' },
];

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function ConfigPage() {
  const stages = usePrepStages();
  const theme = useTheme();
  const setTheme = useSetTheme();

  const [tokens, setTokens] = useState<Record<string, string>>({});

  useEffect(() => {
    if (theme.data) setTokens(theme.data.tokens);
  }, [theme.data]);

  function setToken(key: string, value: string) {
    setTokens((cur) => ({ ...cur, [key]: value }));
  }

  const sortedStages = stages.data
    ? [...stages.data].sort((a, b) => a.position - b.position)
    : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Configuración"
        description="Pipeline de preparación y tema del negocio."
        icon={<Settings className="h-5 w-5" />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pipeline de preparación */}
        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex-row items-center gap-3 border-b border-border pb-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Layers className="h-4 w-4" />
            </span>
            <div className="flex flex-col gap-0.5">
              <CardTitle>Pipeline de preparación</CardTitle>
              <p className="text-xs text-muted-foreground">
                Orden de las etapas por las que pasa cada pedido.
              </p>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            {stages.isLoading && (
              <ol className="flex flex-col gap-0" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <li key={i} className="flex items-stretch gap-4">
                    <div className="flex flex-col items-center">
                      <span className="h-8 w-8 animate-pulse rounded-full bg-muted" />
                      {i < 2 && <span className="w-px flex-1 bg-border" />}
                    </div>
                    <span className="mb-3 h-8 flex-1 animate-pulse rounded-md bg-muted" />
                  </li>
                ))}
              </ol>
            )}

            {stages.isError && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-destructive/40 bg-destructive/5 px-6 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertCircle className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium text-destructive">
                  No se pudo cargar el pipeline.
                </p>
              </div>
            )}

            {stages.data && sortedStages.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Layers className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium">No hay etapas configuradas.</p>
                <p className="text-xs text-muted-foreground">
                  Las etapas del pipeline aparecerán aquí una vez definidas.
                </p>
              </div>
            )}

            {stages.data && sortedStages.length > 0 && (
              <ol className="flex flex-col gap-0">
                {sortedStages.map((stage, index) => {
                  const isLast = index === sortedStages.length - 1;
                  return (
                    <li key={stage.id} className="flex items-stretch gap-4">
                      {/* Numbered circle + connecting line */}
                      <div className="flex flex-col items-center">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold tabular-nums text-primary-foreground shadow-sm">
                          {index + 1}
                        </span>
                        {!isLast && <span className="w-px flex-1 bg-primary/20" />}
                      </div>
                      {/* Stage row */}
                      <div
                        className={cn(
                          'mb-3 flex flex-1 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors hover:border-primary/40',
                          isLast && 'mb-0',
                        )}
                      >
                        {stage.color && (
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-border shadow-sm"
                            style={{ backgroundColor: stage.color }}
                            aria-hidden
                          />
                        )}
                        <span className="text-sm font-medium">{stage.name}</span>
                        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
                          #{stage.position}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        {/* Tema */}
        <Card className="transition-shadow hover:shadow-md">
          <CardHeader className="flex-row items-center gap-3 border-b border-border pb-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Palette className="h-4 w-4" />
            </span>
            <div className="flex flex-col gap-0.5">
              <CardTitle>Tema</CardTitle>
              <p className="text-xs text-muted-foreground">
                Colores configurables por negocio (RF-CFG-002).
              </p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 pt-5">
            {theme.isLoading && (
              <div className="flex flex-col gap-5" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex flex-col gap-2">
                    <span className="h-4 w-24 animate-pulse rounded bg-muted" />
                    <span className="h-12 w-full animate-pulse rounded-lg bg-muted" />
                  </div>
                ))}
              </div>
            )}

            {theme.isError && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-destructive/40 bg-destructive/5 px-6 py-10 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertCircle className="h-5 w-5" />
                </span>
                <p className="text-sm font-medium text-destructive">No se pudo cargar el tema.</p>
              </div>
            )}

            {theme.data &&
              THEME_FIELDS.map((field) => {
                const value = tokens[field.key] ?? '';
                const valid = HEX_RE.test(value);
                const swatch = valid ? value : '#ffffff';
                return (
                  <div key={field.key} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`token-${field.key}`}>{field.label}</Label>
                      {/* Live preview chip */}
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 py-0.5 pl-1 pr-2.5 text-xs font-medium text-muted-foreground">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-border"
                          style={{ backgroundColor: swatch }}
                          aria-hidden
                        />
                        {valid ? value.toUpperCase() : '—'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* Native color picker swatch */}
                      <label
                        className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-border shadow-sm transition-transform hover:scale-105"
                        style={{ backgroundColor: swatch }}
                      >
                        <input
                          type="color"
                          aria-label={`Elegir color ${field.label}`}
                          value={swatch}
                          onChange={(e) => setToken(field.key, e.target.value)}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />
                      </label>
                      <Input
                        id={`token-${field.key}`}
                        value={value}
                        onChange={(e) => setToken(field.key, e.target.value)}
                        placeholder={field.key}
                        className="font-mono"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">{field.hint}</p>
                  </div>
                );
              })}
          </CardContent>
          {theme.data && (
            <CardFooter className="justify-between border-t border-border pt-4">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                Vista previa en vivo
              </span>
              <Button
                disabled={!theme.data || setTheme.isPending}
                onClick={() => setTheme.mutate(tokens)}
              >
                <Save className="h-4 w-4" />
                {setTheme.isPending ? 'Guardando…' : 'Guardar'}
              </Button>
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  );
}
