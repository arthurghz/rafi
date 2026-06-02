import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { generateOpenApi } from '@ts-rest/open-api';
import { contract } from '../src/rest';

// Generates an OpenAPI 3.x doc as a byproduct of the frozen contract.
// Not on the boot path — run with: pnpm --filter @rafi/contracts gen:openapi
const doc = generateOpenApi(contract, {
  info: { title: 'rafi API', version: '0.1.0' },
});

const out = resolve(__dirname, '../../../openapi/rafi.openapi.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(doc, null, 2));
console.log(`✓ wrote ${out}`);
