import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Plan = {
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  cta: string;
  highlighted: boolean;
};

const plans: Plan[] = [
  {
    name: 'Mostrador',
    price: '₲ 0',
    period: 'gratis',
    description: 'Para empezar a vender hoy mismo, sin costos.',
    features: [
      '1 terminal de venta',
      'Pedidos en tiempo real',
      'Menú configurable',
      'Clientes con búsqueda por RUC',
    ],
    cta: 'Empezá gratis',
    highlighted: false,
  },
  {
    name: 'Pro',
    price: '₲ 290.000',
    period: '/mes',
    description: 'Para restaurantes que quieren cocina y delivery ágiles.',
    features: [
      'Todo lo de Mostrador',
      'Cocina KDS en pantalla',
      'Delivery con zonas y mapa',
      'Pagos con Bancard QR',
      'Reportes de ventas',
    ],
    cta: 'Probar rafi',
    highlighted: true,
  },
  {
    name: 'Multi-local',
    price: '₲ 690.000',
    period: '/mes',
    description: 'Para cadenas y franquicias con varias sucursales.',
    features: [
      'Todo lo de Pro',
      'Gestión multi-sucursal',
      'Usuarios y roles avanzados',
      'Soporte prioritario',
    ],
    cta: 'Probar rafi',
    highlighted: false,
  },
];

export function PricingSection() {
  return (
    <section id="precios" aria-labelledby="precios-heading" className="bg-background py-20 md:py-32">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-primary">Precios</p>
          <h2
            id="precios-heading"
            className="mt-3 text-3xl font-semibold tracking-tight text-foreground md:text-5xl"
          >
            Precios simples, en Guaraníes.
          </h2>
          <p className="mt-5 text-base text-muted-foreground md:text-lg">
            Elegí el plan que acompaña a tu negocio. Sin sorpresas, sin contratos largos.
          </p>
        </div>

        <div className="mx-auto mt-16 grid max-w-md gap-6 md:max-w-none md:mt-20 md:grid-cols-3 md:items-start">
          {plans.map((plan) => (
            <Card
              key={plan.name}
              className={cn(
                'relative flex flex-col',
                plan.highlighted
                  ? 'border-primary ring-1 ring-primary shadow-md md:scale-105'
                  : 'shadow-sm',
              )}
            >
              {plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge variant="info" className="border-primary bg-primary text-primary-foreground">
                    Más elegido
                  </Badge>
                </div>
              )}

              <CardHeader className="gap-3 p-8 pb-0">
                <CardTitle className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  {plan.name}
                </CardTitle>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-4xl font-semibold tracking-tight text-foreground md:text-5xl">
                    {plan.price}
                  </span>
                  <span className="text-sm font-medium text-muted-foreground">{plan.period}</span>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{plan.description}</p>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col p-8 pt-8">
                <ul className="flex flex-1 flex-col gap-3.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-foreground">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Check aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  to="/login"
                  className={cn(
                    buttonVariants({
                      variant: plan.highlighted ? 'default' : 'outline',
                      size: 'lg',
                    }),
                    'mt-8 w-full',
                  )}
                >
                  {plan.cta}
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        <p className="mt-10 text-center text-sm text-muted-foreground">
          Todos los planes incluyen actualizaciones y soporte. Sin permanencia.
        </p>
      </div>
    </section>
  );
}
