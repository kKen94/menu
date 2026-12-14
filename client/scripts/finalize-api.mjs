// Runs after orval, in `npm run generate:api`, on the SDK it generated in src/app/api/generated. Three jobs, none of them
// by hand:
//   1. a generated model that duplicates a type the shared `dto` package owns becomes a re-export of it, so `dto` stays
//      the one definition of every type the api and the client share;
//   2. each generated `<Tag>Service` becomes `<Tag>Controller`: it is the api's controller seen from the client, one to
//      one, and the name leaves `*Service` to the client's own facades;
//   3. the root barrel, which the `@api` alias points at, lists every controller and the models.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const GENERATED_DIR = join(import.meta.dirname, '..', 'src', 'app', 'api', 'generated');
const MODEL_DIR = join(GENERATED_DIR, 'model');
const DTO_SRC = join(import.meta.dirname, '..', '..', 'dto', 'src');

/** The names of the classes, interfaces and types the `dto` package exports. */
function dtoNames() {
  const names = new Set();
  for (const file of readdirSync(DTO_SRC)) {
    if (!file.endsWith('.ts')) continue;
    const source = readFileSync(join(DTO_SRC, file), 'utf8');
    for (const match of source.matchAll(/export\s+(?:abstract\s+)?(?:class|interface|type|enum)\s+(\w+)/g)) {
      names.add(match[1]);
    }
  }
  return names;
}

function reuseDtoTypes() {
  const owned = dtoNames();
  for (const file of readdirSync(MODEL_DIR)) {
    if (!file.endsWith('.ts') || file === 'index.ts') continue;
    const path = join(MODEL_DIR, file);
    const name = readFileSync(path, 'utf8').match(/export\s+(?:interface|type)\s+(\w+)/)?.[1];
    if (name && owned.has(name)) writeFileSync(path, `export type { ${name} } from 'dto';\n`);
  }
}

/** The folders orval writes one tag's controller into: every folder but the models'. */
function tagFolders() {
  return readdirSync(GENERATED_DIR, { withFileTypes: true }).filter(
    entry => entry.isDirectory() && entry.name !== 'model',
  );
}

function renameServicesToControllers() {
  for (const folder of tagFolders()) {
    for (const file of readdirSync(join(GENERATED_DIR, folder.name))) {
      if (!file.endsWith('.service.ts')) continue;
      const path = join(GENERATED_DIR, folder.name, file);
      writeFileSync(path, readFileSync(path, 'utf8').replace(/\bclass (\w+)Service\b/g, 'class $1Controller'));
    }
  }
}

function writeRootBarrel() {
  const lines = [];
  for (const folder of tagFolders()) {
    for (const file of readdirSync(join(GENERATED_DIR, folder.name))) {
      if (file.endsWith('.service.ts')) lines.push(`export * from './${folder.name}/${file.replace(/\.ts$/, '')}';`);
    }
  }
  lines.push(`export * from './model';`);
  writeFileSync(join(GENERATED_DIR, 'index.ts'), `${lines.sort().join('\n')}\n`);
}

reuseDtoTypes();
renameServicesToControllers();
writeRootBarrel();
