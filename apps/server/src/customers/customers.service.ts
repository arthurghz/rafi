import { Injectable, NotFoundException } from '@nestjs/common';
import type { CustomerDto } from '@rafi/contracts';
import { PrismaService } from '../infra/prisma.service';

const TURUC_TIMEOUT_MS = 2500;

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  private toDto(c: any): CustomerDto {
    return {
      id: c.id,
      name: c.name,
      ruc: c.ruc ?? null,
      phone: c.phone ?? null,
      address: c.address ?? null,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async list(query?: string): Promise<CustomerDto[]> {
    const where = query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' as const } },
            { phone: { contains: query, mode: 'insensitive' as const } },
            { ruc: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {};
    const rows = await this.prisma.customer.findMany({ where, orderBy: { name: 'asc' } });
    return rows.map((c) => this.toDto(c));
  }

  async get(id: number): Promise<CustomerDto> {
    const c = await this.prisma.customer.findUnique({ where: { id } });
    if (!c) throw new NotFoundException();
    return this.toDto(c);
  }

  async create(input: {
    name: string;
    ruc?: string;
    phone?: string;
    address?: string;
  }): Promise<CustomerDto> {
    const c = await this.prisma.customer.create({
      data: {
        name: input.name,
        ruc: input.ruc,
        phone: input.phone,
        address: input.address,
      },
    });
    return this.toDto(c);
  }

  async update(
    id: number,
    input: { name?: string; ruc?: string; phone?: string; address?: string },
  ): Promise<CustomerDto> {
    const exists = await this.prisma.customer.findUnique({ where: { id } });
    if (!exists) throw new NotFoundException();
    const c = await this.prisma.customer.update({ where: { id }, data: input });
    return this.toDto(c);
  }

  /**
   * RF-CLI-003 — resolve a RUC's razon social via the turuc public API,
   * with a short timeout and an offline-friendly fallback so the demo
   * always works. Never throws for a non-empty ruc.
   */
  async lookupRuc(ruc: string): Promise<{ ruc: string; razonSocial: string }> {
    const fallback = { ruc, razonSocial: `CONTRIBUYENTE ${ruc}` };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TURUC_TIMEOUT_MS);
    try {
      const url = `https://fast.turuc.com.py/api/contribuyente/search?search=${encodeURIComponent(
        ruc,
      )}&page=0`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return fallback;
      const json: any = await res.json();
      const razonSocial = json?.data?.contribuyentes?.[0]?.razonSocial;
      if (typeof razonSocial === 'string' && razonSocial.length > 0) {
        return { ruc, razonSocial };
      }
      return fallback;
    } catch {
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  }
}
