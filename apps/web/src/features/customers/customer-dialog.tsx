import { useState } from 'react';
import { Loader2, MapPin, Phone, Search, User, UserPlus, X } from 'lucide-react';
import type { CustomerDto } from '@rafi/contracts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useCreateCustomer, useLookupRuc, useUpdateCustomer } from './api';

export function CustomerDialog({
  customer,
  onClose,
}: {
  customer: CustomerDto | null;
  onClose: () => void;
}) {
  const createCustomer = useCreateCustomer();
  const updateCustomer = useUpdateCustomer();
  const lookupRuc = useLookupRuc();

  const [name, setName] = useState(customer?.name ?? '');
  const [ruc, setRuc] = useState(customer?.ruc ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [address, setAddress] = useState(customer?.address ?? '');
  const [rucError, setRucError] = useState<string | null>(null);

  const isEdit = customer !== null;
  const pending = createCustomer.isPending || updateCustomer.isPending;
  const canSubmit = name.trim().length > 0 && !pending;

  async function lookup() {
    setRucError(null);
    const value = ruc.trim();
    if (!value) return;
    try {
      const res = await lookupRuc.mutateAsync(value);
      setName(res.razonSocial);
    } catch {
      setRucError('No se encontró ese RUC.');
    }
  }

  async function submit() {
    const body = {
      name: name.trim(),
      ruc: ruc.trim() || undefined,
      phone: phone.trim() || undefined,
      address: address.trim() || undefined,
    };
    if (isEdit) {
      await updateCustomer.mutateAsync({ id: customer.id, body });
    } else {
      await createCustomer.mutateAsync(body);
    }
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {isEdit ? <User className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            </span>
            <div className="flex flex-col gap-0.5">
              <CardTitle>{isEdit ? 'Editar cliente' : 'Nuevo cliente'}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {isEdit ? 'Actualizá los datos del cliente.' : 'Cargá los datos del cliente.'}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ruc">RUC</Label>
            <div className="flex gap-2">
              <Input
                id="ruc"
                value={ruc}
                onChange={(e) => {
                  setRuc(e.target.value);
                  setRucError(null);
                }}
                placeholder="Ej. 80012345-6"
              />
              <Button
                type="button"
                variant="outline"
                onClick={lookup}
                disabled={!ruc.trim() || lookupRuc.isPending}
              >
                {lookupRuc.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Buscar RUC
              </Button>
            </div>
            {rucError && <p className="text-xs text-destructive">{rucError}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Nombre</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Razón social o nombre"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone" className="flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-muted-foreground" /> Teléfono
            </Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej. 0981 123 456"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="address" className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" /> Dirección
            </Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Dirección de entrega"
            />
          </div>
        </CardContent>
        <CardFooter className="justify-end">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {pending ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear cliente'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
