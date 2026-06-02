import { PrismaClient } from '@prisma/client';
import { hash } from '@node-rs/argon2';

const prisma = new PrismaClient();

async function main() {
  // Idempotent: if there's already a user, the seed has run.
  if ((await prisma.user.count()) > 0) {
    console.log('seed: data already present — skipping');
    return;
  }

  const roles = await Promise.all([
    prisma.role.create({ data: { code: 'ADMIN', name: 'Administrador' } }),
    prisma.role.create({ data: { code: 'CASHIER', name: 'Cajero' } }),
    prisma.role.create({ data: { code: 'KITCHEN', name: 'Cocina' } }),
    prisma.role.create({ data: { code: 'DELIVERY', name: 'Repartidor' } }),
  ]);

  await prisma.user.create({
    data: {
      username: 'admin',
      name: 'Administrador',
      passwordHash: await hash('changeme'),
      roleId: roles[0].id,
    },
  });

  // A delivery driver (role DELIVERY) — log in as repartidor / changeme.
  const repartidor = await prisma.user.create({
    data: {
      username: 'repartidor',
      name: 'Carlos Repartidor',
      passwordHash: await hash('changeme'),
      roleId: roles[3].id,
      phone: '+595981222333',
    },
  });

  // Configurable 6-stage prep pipeline (RN-EST example).
  const stageNames = ['Recepción', 'En cola', 'En preparación', 'Listo', 'Despacho', 'Entregado'];
  const stages = [];
  for (let i = 0; i < stageNames.length; i++) {
    stages.push(
      await prisma.prepStage.create({ data: { name: stageNames[i], position: i + 1 } }),
    );
  }

  const cat = await prisma.category.create({ data: { name: 'General' } });
  const burger = await prisma.product.create({
    data: { name: 'Hamburguesa Clásica', priceGs: 35000, categoryId: cat.id },
  });
  const pizza = await prisma.product.create({
    data: { name: 'Pizza Grande', priceGs: 60000, divisible: true, categoryId: cat.id },
  });
  const soda = await prisma.product.create({
    data: { name: 'Gaseosa 500ml', priceGs: 8000, categoryId: cat.id },
  });
  const empanada = await prisma.product.create({
    data: { name: 'Empanada', priceGs: 6000, categoryId: cat.id },
  });

  // Two OVERLAPPING PostGIS coverage zones (priority breaks the tie) — RF-DEL-001/002.
  await prisma.$executeRawUnsafe(
    `INSERT INTO "Zone"(name, priority, "feeGs", area) VALUES
     ('Centro', 10, 8000, ST_GeomFromText('POLYGON((-57.65 -25.32, -57.60 -25.32, -57.60 -25.27, -57.65 -25.27, -57.65 -25.32))', 4326))`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO "Zone"(name, priority, "feeGs", area) VALUES
     ('Zona Amplia', 1, 15000, ST_GeomFromText('POLYGON((-57.70 -25.40, -57.55 -25.40, -57.55 -25.20, -57.70 -25.20, -57.70 -25.40))', 4326))`,
  );

  // Sample orders so the board isn't empty.
  await prisma.order.create({
    data: {
      code: 1,
      customerName: 'JUAN PEREZ',
      phone: '+595981111111',
      modality: 'DELIVERY',
      state: 'VIGENTE',
      priority: 2, // urgent → red badge
      prepStageId: stages[1].id,
      assignedToId: repartidor.id,
      totalGs: 43000,
      items: {
        create: [
          { productId: burger.id, label: burger.name, quantity: 1, priceGs: 35000 },
          { productId: soda.id, label: soda.name, quantity: 1, priceGs: 8000 },
        ],
      },
    },
  });
  await prisma.order.create({
    data: {
      code: 2,
      customerName: 'MARIA GOMEZ',
      modality: 'PICKUP',
      state: 'VIGENTE',
      priority: 1,
      prepStageId: stages[0].id,
      totalGs: 60000,
      items: { create: [{ productId: pizza.id, label: pizza.name, quantity: 1, priceGs: 60000 }] },
    },
  });
  await prisma.order.create({
    data: {
      code: 3,
      customerName: 'CARLOS DUARTE',
      modality: 'DINE_IN',
      state: 'VIGENTE',
      priority: 1,
      prepStageId: stages[2].id,
      totalGs: 18000,
      items: { create: [{ productId: empanada.id, label: empanada.name, quantity: 3, priceGs: 18000 }] },
    },
  });

  // Initial driver location (central Asunción) so the tracking map has a pin.
  await prisma.driverLocation.create({
    data: { userId: repartidor.id, lat: -25.3, lon: -57.63 },
  });

  console.log('seed: done (admin + repartidor / changeme, 4 products, 2 zones, 3 orders)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
