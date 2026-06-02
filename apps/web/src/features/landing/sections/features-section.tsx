import {
  Bell,
  ChefHat,
  MapPin,
  BookOpen,
  CreditCard,
  BarChart3,
  type LucideIcon,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type Feature = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const features: Feature[] = [
  {
    icon: Bell,
    title: 'Pedidos en tiempo real',
    description:
      'Recibí y gestioná las comandas de tu salón al instante, sin papeles ni demoras.',
  },
  {
    icon: ChefHat,
    title: 'Pantalla de cocina (KDS)',
    description:
      'Tu cocina ve cada pedido al toque y marca lo que ya está listo para servir.',
  },
  {
    icon: MapPin,
    title: 'Delivery con zonas y mapa',
    description:
      'Definí zonas de cobertura en el mapa y calculá el envío automáticamente.',
  },
  {
    icon: BookOpen,
    title: 'Menú configurable',
    description:
      'Armá tu carta con categorías, variantes y precios listos para vender.',
  },
  {
    icon: CreditCard,
    title: 'Pagos y facturación',
    description:
      'Cobrá en efectivo, tarjeta o QR y facturá todo conciliado en un solo lugar.',
  },
  {
    icon: BarChart3,
    title: 'Reportes y cierre de día',
    description:
      'Cerrá la caja con un clic y entendé tus ventas con reportes claros cada día.',
  },
];

export function FeaturesSection() {
  return (
    <section id="funcionalidades" className="bg-background py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-primary">Funcionalidades</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Todo lo que tu operación necesita.
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground md:text-lg">
            Desde el pedido hasta el cierre de caja, rafi reúne en una sola
            plataforma todo lo que tu restaurante usa cada día.
          </p>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <Card
              key={title}
              className="h-full transition-shadow hover:shadow-md"
            >
              <CardHeader className="p-6">
                <div
                  className={cn(
                    'flex size-12 items-center justify-center rounded-xl',
                    'bg-primary/10 text-primary',
                  )}
                >
                  <Icon className="size-6" aria-hidden="true" />
                </div>
                <CardTitle className="mt-5 text-lg">{title}</CardTitle>
              </CardHeader>
              <CardContent className="px-6 pb-6">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
