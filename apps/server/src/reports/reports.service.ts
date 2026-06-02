import { Injectable } from '@nestjs/common';
import { PrismaService } from '../infra/prisma.service';

export interface DailySalesReport {
  date: string;
  orderCount: number;
  totalGs: number;
  byModality: { modality: string; count: number; totalGs: number }[];
}

export interface TopProduct {
  productId: number | null;
  name: string;
  quantity: number;
  totalGs: number;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the [startOfDay, nextDay) range and the YYYY-MM-DD label for a date query. */
  private dayRange(date?: string): { start: Date; end: Date; label: string } {
    const base = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00.000Z`) : new Date();
    const start = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, 0, 0),
    );
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    const label = start.toISOString().slice(0, 10);
    return { start, end, label };
  }

  async dailySales(date?: string): Promise<DailySalesReport> {
    const { start, end, label } = this.dayRange(date);
    const where = { createdAt: { gte: start, lt: end } };

    const [agg, grouped] = await Promise.all([
      this.prisma.order.aggregate({
        where,
        _count: { _all: true },
        _sum: { totalGs: true },
      }),
      this.prisma.order.groupBy({
        by: ['modality'],
        where,
        _count: { _all: true },
        _sum: { totalGs: true },
      }),
    ]);

    return {
      date: label,
      orderCount: agg._count._all,
      totalGs: Number(agg._sum.totalGs ?? 0),
      byModality: grouped.map((g) => ({
        modality: g.modality,
        count: g._count._all,
        totalGs: Number(g._sum.totalGs ?? 0),
      })),
    };
  }

  async topProducts(date?: string): Promise<TopProduct[]> {
    const { start, end } = this.dayRange(date);

    const grouped = await this.prisma.orderItem.groupBy({
      by: ['productId', 'label'],
      where: { order: { createdAt: { gte: start, lt: end } } },
      _sum: { quantity: true, priceGs: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 10,
    });

    return grouped.map((g) => ({
      productId: g.productId ?? null,
      name: g.label,
      quantity: Number(g._sum.quantity ?? 0),
      totalGs: Number(g._sum.priceGs ?? 0),
    }));
  }
}
