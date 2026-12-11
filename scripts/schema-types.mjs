// Narrow generator for the schema vocabulary used by this project's OpenAPI file.
// It intentionally fails on unsupported schema constructs instead of guessing types.
export function generateTypes(spec) {
    const schemas = spec.components?.schemas;
    if (!schemas || !spec.paths) throw new Error('Missing OpenAPI schemas or paths');
    function type(schema) {
        if (schema.$ref) {
            const prefix = '#/components/schemas/';
            const name = schema.$ref.slice(prefix.length);
            if (!schema.$ref.startsWith(prefix) || !Object.hasOwn(schemas, name))
                throw new Error(`Unknown schema reference: ${schema.$ref}`);
            return `components["schemas"][${JSON.stringify(name)}]`;
        }
        if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join(' | ');
        if (schema.oneOf || schema.anyOf || Array.isArray(schema.type))
            throw new Error('Unsupported schema union');
        let own;
        switch (schema.type) {
            case 'string':
                own = 'string';
                break;
            case 'integer':
            case 'number':
                own = 'number';
                break;
            case 'boolean':
                own = 'boolean';
                break;
            case 'array':
                own = `Array<${type(schema.items)}>`;
                break;
            case 'object':
                if (schema.properties)
                    own =
                        '{ ' +
                        Object.entries(schema.properties)
                            .map(
                                ([name, value]) =>
                                    `${name}${schema.required?.includes(name) ? '' : '?'}: ${type(value)};`,
                            )
                            .join(' ') +
                        ' }';
                else if (!schema.allOf) throw new Error('Unsupported unstructured object');
                break;
            case undefined:
                if (!schema.allOf) throw new Error('Schema type missing');
                break;
            default:
                throw new Error(`Unsupported type: ${schema.type}`);
        }
        const parts = [...(own ? [own] : []), ...(schema.allOf ?? []).map(type)];
        if (!parts.length) throw new Error('No type generated');
        return parts.join(' & ');
    }
    const lines = [
        '// Generated from schema/openapi.yaml by scripts/generate-api.mjs. Do not edit.',
        'export interface components {',
        '  schemas: {',
    ];
    for (const [name, schema] of Object.entries(schemas))
        lines.push(`    ${name}: ${type(schema)};`);
    lines.push('  };', '}', '', 'export const contractOperations = {');
    for (const [path, methods] of Object.entries(spec.paths)) {
        for (const [method, operation] of Object.entries(methods)) {
            if (!operation.operationId) continue;
            const success = Object.keys(operation.responses)
                .filter((code) => /^2\d\d$/.test(code))
                .map(Number);
            lines.push(
                `  ${operation.operationId}: { method: ${JSON.stringify(method.toUpperCase())}, path: ${JSON.stringify(path)}, success: ${JSON.stringify(success)} },`,
            );
        }
    }
    lines.push(
        '} as const;',
        '',
        'export const contractConstraints = {',
        `  usernamePattern: ${JSON.stringify(schemas.Username.pattern)},`,
        `  passwordPattern: ${JSON.stringify(schemas.Password.pattern)},`,
        `  uuidPattern: ${JSON.stringify(schemas.UUIDv4.pattern)},`,
        `  addQuantity: ${JSON.stringify({ minimum: schemas.CartAddition.properties.quantity.minimum, maximum: schemas.CartAddition.properties.quantity.maximum })},`,
        `  editQuantity: ${JSON.stringify({ minimum: schemas.CartQuantityUpdate.properties.quantity.minimum, maximum: schemas.CartQuantityUpdate.properties.quantity.maximum })},`,
        `  developmentUrl: ${JSON.stringify(spec.servers.find((s) => s.description === 'Development').url)},`,
        '} as const;',
        '',
    );
    return lines.join('\n');
}
