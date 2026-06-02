import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';

const reassurances = ['Gratis para empezar', 'Sin tarjeta', 'Listo en minutos'];

export function CtaSection() {
  return (
    <section aria-labelledby="cta-heading" className="bg-background py-20 md:py-28">
      <div className="mx-auto max-w-5xl px-6">
        <div className="relative overflow-hidden rounded-2xl bg-primary px-6 py-16 text-center text-primary-foreground shadow-sm md:px-16 md:py-24">
          {/* Soft decorative tints — kept subtle, no extra hue */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-foreground/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-primary-foreground/10 blur-2xl"
          />

          <div className="relative">
            <p className="text-sm font-medium text-primary-foreground/80">Empezá hoy</p>

            <h2
              id="cta-heading"
              className="mx-auto mt-3 max-w-3xl text-balance text-3xl font-semibold tracking-tight md:text-5xl"
            >
              Empezá a ordenar tu operación hoy.
            </h2>

            <p className="mx-auto mt-5 max-w-xl text-pretty text-base text-primary-foreground/85 md:text-lg">
              Pedidos en tiempo real, cocina, delivery, menú y pagos en un solo lugar. Sin
              instalaciones, sin complicaciones.
            </p>

            <div className="mt-9 flex justify-center">
              <Link
                to="/login"
                className={cn(
                  buttonVariants({ size: 'lg' }),
                  'bg-primary-foreground px-7 text-base font-medium text-primary shadow-sm hover:bg-primary-foreground/90',
                )}
              >
                Empezá gratis
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <ul className="mx-auto mt-8 flex max-w-md flex-col items-center justify-center gap-3 text-sm text-primary-foreground/80 sm:flex-row sm:gap-6">
              {reassurances.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-primary-foreground" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
