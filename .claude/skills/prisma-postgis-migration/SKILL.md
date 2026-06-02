---
name: prisma-postgis-migration
description: >-
  Add or change a Prisma model and migration for rafi's PostgreSQL database, including
  PostGIS geometry columns for coverage-zone polygons and order coordinates, and
  point-in-polygon queries. Use when adding/altering a table, adding a geometry/geography
  column, writing a spatial query, or when the user says "add a Prisma model", "create a
  migration", "store the zone polygon", "point in polygon", or mentions PostGIS/geometry/
  lat-lon. Keep money columns as integer (Guaraní), and timestamps generic-per-stage.
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Write Bash(pnpm:*) Bash(npx:*)
---

# prisma-postgis-migration

## Overview
Evolve the schema safely. rafi stores coverage zones as polygons and order locations as
points; point-in-polygon zone resolution should run in the database (PostGIS), not re-read
a JSON file per call like the legacy SRV+SYS did.

## Instructions
1. Edit `apps/server/prisma/schema.prisma`. Conventions:
   - Money columns: `Int` (Guaraní, no decimals). Never `Float`/`Decimal` for Gs.
   - Per-stage timestamps: generic, keyed by pipeline stage id — not trade-bound names.
   - Soft delete where the spec requires (customers): `deletedAt`, not physical delete.
   - Foreign keys for the normalized entities (Category, Modifier, Variant, CombinationMatrix)
     replacing legacy delimited strings / fixed-type tables.
2. **Geometry**: Prisma lacks native PostGIS types — declare the column with
   `Unsupported("geometry(Polygon,4326)")` (zones) / `Unsupported("geometry(Point,4326)")`
   (order coords), and enable the extension in a migration: `CREATE EXTENSION IF NOT EXISTS
   postgis;`. Add a GiST index on geometry columns.
3. Generate the migration: `pnpm --filter @rafi/server prisma migrate dev --name <change>`,
   then hand-edit the SQL to add the extension, the geometry column, GiST index, and any
   polygon-validity constraint (≥3 vertices, closed ring). Keep generated + hand SQL in one
   migration file.
4. Point-in-polygon resolution as a raw query in the service:
   `ST_Contains(zone.geom, ST_SetSRID(ST_MakePoint(lon,lat),4326))`, ordered by zone
   priority for deterministic single-zone selection; expose `dentroDeCobertura` explicitly
   (distinct from tariff 0); define the no-coverage policy (RN-DEL-*).
5. Run `prisma generate`; add a migration-up test if behavior is risky.

## Edge cases
- Border counts as inside (use `ST_Contains`/`ST_Intersects` per the spec's winding rule).
- Overlapping zones → priority/order tie-break, never "return all" (legacy bug).
- Day-close resets correlatives but not internal UUIDs — keep both columns (RF-CFG-004).

## Examples
- "Store zones with polygons (RF-DEL-002)" → `Zone` model with `Unsupported("geometry(Polygon,4326)")`,
  `tarifa Int`, `prioridad Int`, `activa Boolean`, GiST index; quote service uses ST_Contains.
