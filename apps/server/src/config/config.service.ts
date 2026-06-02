import { Injectable } from '@nestjs/common';
import type { PrepStageDto } from '@rafi/contracts';
import { PrismaService } from '../infra/prisma.service';

@Injectable()
export class ConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async listPrepStages(): Promise<PrepStageDto[]> {
    const stages = await this.prisma.prepStage.findMany({ orderBy: { position: 'asc' } });
    return stages.map((s) => ({
      id: s.id,
      name: s.name,
      position: s.position,
      color: s.color ?? null,
    }));
  }

  async getTheme(): Promise<{ tokens: Record<string, string> }> {
    const setting = await this.prisma.setting.findUnique({ where: { key: 'theme' } });
    if (!setting) return { tokens: {} };
    return { tokens: setting.value as Record<string, string> };
  }

  async setTheme(tokens: Record<string, string>): Promise<{ tokens: Record<string, string> }> {
    await this.prisma.setting.upsert({
      where: { key: 'theme' },
      create: { key: 'theme', value: tokens },
      update: { value: tokens },
    });
    return { tokens };
  }
}
