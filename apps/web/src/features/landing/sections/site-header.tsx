import { Link } from 'react-router-dom'
import { UtensilsCrossed } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const navLinks = [
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#funcionalidades', label: 'Funcionalidades' },
  { href: '#precios', label: 'Precios' },
  { href: '#seguridad', label: 'Seguridad' },
]

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-card/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link
          to="/"
          className="flex items-center gap-2"
          aria-label="rafi — inicio"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-lg font-bold tracking-tight text-foreground">
            rafi
          </span>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-8 md:flex"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            to="/login"
            className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}
          >
            Ingresar
          </Link>
          <Link
            to="/login"
            className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
          >
            Empezá gratis
          </Link>
        </div>
      </div>
    </header>
  )
}
