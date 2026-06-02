import { UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';

export function SiteFooter() {
  const columns = [
    {
      title: 'Producto',
      links: [
        { label: 'Funcionalidades', href: '#funcionalidades' },
        { label: 'Precios', href: '#precios' },
        { label: 'Seguridad', href: '#seguridad' },
      ],
    },
    {
      title: 'Empresa',
      links: [
        { label: 'Nosotros', href: '#nosotros' },
        { label: 'Contacto', href: '#contacto' },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Términos', href: '#terminos' },
        { label: 'Privacidad', href: '#privacidad' },
      ],
    },
  ];

  const bottomLinks = [
    { label: 'Términos', href: '#terminos' },
    { label: 'Privacidad', href: '#privacidad' },
    { label: 'Estado', href: '#estado' },
  ];

  return (
    <footer className="border-t border-border bg-card py-12">
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"
              >
                <UtensilsCrossed className="h-4 w-4" />
              </span>
              <span className="text-lg font-semibold tracking-tight text-foreground">
                rafi
              </span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              La plataforma de gestión para tu gastronomía en Paraguay.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {columns.map((column) => (
              <nav key={column.title} aria-label={column.title}>
                <h2 className="text-sm font-semibold text-foreground">
                  {column.title}
                </h2>
                <ul className="mt-4 space-y-3">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="text-sm text-muted-foreground transition-colors hover:text-primary"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-10 border-t border-border pt-6">
          <div className="flex flex-col items-start justify-between gap-4 text-sm text-muted-foreground sm:flex-row sm:items-center">
            <p>© 2026 rafi · Hecho en Paraguay 🇵🇾</p>
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
              {bottomLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="transition-colors hover:text-primary"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <Link
                  to="/login"
                  className="font-medium text-primary transition-colors hover:text-primary/80"
                >
                  Empezá gratis
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
