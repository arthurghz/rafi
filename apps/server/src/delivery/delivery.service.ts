import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AddressQuoteResult,
  DriverDto,
  DriverLocationDto,
  OrderDto,
  QuoteResult,
  ZoneDto,
} from '@rafi/contracts';
import { PrismaService } from '../infra/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

@Injectable()
export class DeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rt: RealtimeGateway,
  ) {}

  private toOrderDto(o: any): OrderDto {
    return {
      id: o.id,
      code: o.code,
      customerName: o.customerName,
      phone: o.phone ?? null,
      modality: o.modality,
      state: o.state,
      priority: o.priority,
      totalGs: o.totalGs,
      prepStageId: o.prepStageId ?? null,
      assignedToId: o.assignedToId ?? null,
      note: o.note ?? null,
      paymentMethod: o.paymentMethod ?? null,
      paid: o.paid ?? false,
      factura: o.factura ?? false,
      items: (o.items ?? []).map((it: any) => ({
        id: it.id,
        productId: it.productId ?? null,
        label: it.label,
        quantity: it.quantity,
        priceGs: it.priceGs,
      })),
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    };
  }

  async listDrivers(): Promise<DriverDto[]> {
    const drivers = await this.prisma.user.findMany({
      where: { role: { code: 'DELIVERY' } },
      orderBy: { name: 'asc' },
    });
    return drivers.map((d) => ({ id: d.id, name: d.name, username: d.username }));
  }

  async assignDriver(orderId: number, driverId: number | null): Promise<OrderDto> {
    const exists = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!exists) throw new NotFoundException();
    const o = await this.prisma.order.update({
      where: { id: orderId },
      data: { assignedToId: driverId },
      include: { items: true },
    });
    const dto = this.toOrderDto(o);
    this.rt.emitOrderUpdated(dto);
    return dto;
  }

  async myOrders(driverId: number): Promise<OrderDto[]> {
    const rows = await this.prisma.order.findMany({
      where: { assignedToId: driverId, state: { not: 'FINALIZADO' } },
      include: { items: true },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((o) => this.toOrderDto(o));
  }

  async postLocation(driverId: number, lat: number, lon: number): Promise<{ ok: boolean }> {
    const loc = await this.prisma.driverLocation.upsert({
      where: { userId: driverId },
      create: { userId: driverId, lat, lon },
      update: { lat, lon },
      include: { user: true },
    });
    this.rt.emitDriverLocation({
      driverId,
      driverName: loc.user.name,
      lat,
      lon,
      updatedAt: loc.updatedAt.toISOString(),
    });
    return { ok: true };
  }

  async getLocations(): Promise<DriverLocationDto[]> {
    const rows = await this.prisma.driverLocation.findMany({ include: { user: true } });
    return rows.map((r) => ({
      driverId: r.userId,
      driverName: r.user.name,
      lat: r.lat,
      lon: r.lon,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  /**
   * Geocode a free-text address with the public Photon API (OpenStreetMap data,
   * no API key), biased toward Asunción. Returns null on miss/timeout/error.
   */
  private async geocode(
    address: string,
  ): Promise<{ lat: number; lon: number; displayName: string } | null> {
    // Note: Photon only supports a few `lang` values (es is not one — it 400s), so omit it.
    const url =
      'https://photon.komoot.io/api/?limit=1&lat=-25.3&lon=-57.6&q=' +
      encodeURIComponent(address);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'rafi-delivery/1.0 (demo)' },
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: Record<string, string>;
        }>;
      };
      const feature = data.features?.[0];
      const coords = feature?.geometry?.coordinates;
      if (!coords) return null;
      const [lon, lat] = coords;
      const p = feature?.properties ?? {};
      const street = p.street
        ? p.housenumber
          ? `${p.street} ${p.housenumber}`
          : p.street
        : undefined;
      const displayName =
        [p.name, street, p.city ?? p.district, p.state, p.country].filter(Boolean).join(', ') ||
        address;
      return { lat: Number(lat), lon: Number(lon), displayName };
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async quoteByAddress(address: string): Promise<AddressQuoteResult> {
    const geo = await this.geocode(address);
    if (!geo) {
      return {
        found: false,
        resolvedAddress: null,
        lat: null,
        lon: null,
        covered: false,
        zoneId: null,
        zoneName: null,
        feeGs: null,
      };
    }
    const q = await this.quote(geo.lat, geo.lon);
    return {
      found: true,
      resolvedAddress: geo.displayName,
      lat: geo.lat,
      lon: geo.lon,
      ...q,
    };
  }

  async listZones(): Promise<ZoneDto[]> {
    // Zone.area is PostGIS geometry — not selectable via Prisma. Use raw SQL.
    const rows = await this.prisma.$queryRaw<
      { id: number; name: string; priority: number; feeGs: number | bigint }[]
    >`SELECT id, name, priority, "feeGs" FROM "Zone" ORDER BY priority DESC, name ASC`;

    return rows.map((r) => ({
      id: Number(r.id),
      name: r.name,
      priority: Number(r.priority),
      feeGs: Number(r.feeGs),
    }));
  }

  async quote(lat: number, lon: number): Promise<QuoteResult> {
    // Point-in-polygon (RF-DEL-001). lat/lon interpolated through the tagged
    // template so they are parameterized; ST_MakePoint takes (lon, lat).
    const rows = await this.prisma.$queryRaw<
      { id: number; name: string; feeGs: number | bigint }[]
    >`SELECT id, name, "feeGs" FROM "Zone"
      WHERE ST_Contains(area, ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326))
      ORDER BY priority DESC
      LIMIT 1`;

    const r = rows[0];
    if (!r) {
      return { covered: false, zoneId: null, zoneName: null, feeGs: null };
    }
    return {
      covered: true,
      zoneId: Number(r.id),
      zoneName: r.name,
      feeGs: Number(r.feeGs),
    };
  }
}
