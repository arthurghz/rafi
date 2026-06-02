import {
  Radio,
  MapPin,
  CircleDollarSign,
  MonitorSmartphone,
  RefreshCw,
  SlidersHorizontal,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

type Seal = {
  icon: LucideIcon;
  label: string;
};

type Pillar = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const seals: Seal[] = [
  { icon: Radio, label: 'Tiempo real' },
  { icon: MapPin, label: 'Zonas PostGIS' },
  { icon: CircleDollarSign, label: '₲ Guaraníes' },
  { icon: MonitorSmartphone, label: 'Multi-dispositivo' },
];

const pillars: Pillar[] = [
  {
    icon: RefreshCw,
    title: 'Sincronización total',
    description: 'Mostrador, cocina y reparto siempre al instante, sin recargar ni esperar.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Configurable por negocio',
    description: 'Definí tus etapas, zonas de envío y tema visual a la medida de tu local.',
  },
  {
    icon: ShieldCheck,
    title: 'Datos en tu control',
    description: 'Tu información queda ordenada y respaldada, lista para exportar cuando quieras.',
  },
  {
    icon: TrendingUp,
    title: 'Listo para crecer',
    description: 'Sumá sucursales y equipo sin rehacer nada: rafi escala con tu negocio.',
  },
];

export function TestimonialsSection() {
  return (
    <section
      id="seguridad"
      aria-labelledby="seguridad-heading"
      className="bg-background py-16 md:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-primary">Por qué rafi</p>
          <h2
            id="seguridad-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-foreground md:text-4xl lg:text-5xl"
          >
            Pensado para gastronomía paraguaya.
          </h2>
          <p className="mt-4 text-base text-muted-foreground md:text-lg">
            Una base sólida y confiable, construida para el día a día de restaurantes, cafés y
            food trucks del Paraguay.
          </p>
        </div>

        <ul className="mx-auto mt-12 flex max-w-3xl flex-wrap items-start justify-center gap-x-10 gap-y-8 sm:gap-x-16">
          {seals.map(({ icon: Icon, label }) => (
            <li key={label} className="flex w-24 flex-col items-center gap-3 text-center">
              <span className="flex size-16 items-center justify-center rounded-full border border-border bg-background text-primary shadow-sm">
                <Icon className="size-7" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-foreground">{label}</span>
            </li>
          ))}
        </ul>

        <div className="mt-12 overflow-hidden rounded-xl border border-border shadow-sm md:mt-16">
          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-4 md:divide-x md:divide-y-0">
            {pillars.map(({ icon: Icon, title, description }) => (
              <div key={title} className="flex flex-col gap-3 p-6 md:p-8">
                <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
