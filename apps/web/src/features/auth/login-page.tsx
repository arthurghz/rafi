import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UtensilsCrossed } from 'lucide-react';
import { useAuth } from '@/app/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('changeme');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const homeFor = (role?: string) => (role === 'DELIVERY' ? '/mis-entregas' : '/inicio');

  if (user) {
    navigate(homeFor(user.role), { replace: true });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const u = await login(username, password);
      navigate(homeFor(u.role), { replace: true });
    } catch {
      setError('Credenciales inválidas');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <UtensilsCrossed className="h-7 w-7" />
          </span>
          <CardTitle className="text-xl">rafi</CardTitle>
          <p className="text-sm text-muted-foreground">Ingresá para gestionar pedidos</p>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="username">Usuario</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            <Button type="submit" disabled={busy} className="mt-1">
              {busy ? 'Ingresando…' : 'Ingresar'}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Demo: <span className="font-medium">admin / changeme</span>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
