import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';
import { generateTypes } from './schema-types.mjs';
const schema = new URL('../schema/openapi.yaml', import.meta.url);
const target = new URL('../src/app/api/schema.generated.ts', import.meta.url);
const generated = generateTypes(parse(readFileSync(schema, 'utf8')));
if (process.argv.includes('--check')) {
    if (readFileSync(target, 'utf8') !== generated) {
        console.error('OpenAPI generated types are out of date. Run npm run api:generate.');
        process.exitCode = 1;
    } else console.log('OpenAPI generated types match the contract.');
} else {
    writeFileSync(target, generated);
    console.log('Generated OpenAPI models and operation metadata.');
}
