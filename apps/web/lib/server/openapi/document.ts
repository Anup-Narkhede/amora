import { z, type ZodType } from 'zod';
import { endpoints, type Endpoint } from './endpoints';
import { errorReply, names } from './replies';

type Json = Record<string, unknown>;

/** Moves named parts to one shared list, and points every use at it. */
function toSchema(schema: ZodType, io: 'input' | 'output', shared: Json): Json {
  const { $schema: _, $defs = {}, ...rest } = z.toJSONSchema(schema, {
    metadata: names,
    io,
    unrepresentable: 'any',
    override: ({ jsonSchema }) => {
      // A schema's own name would otherwise be left inside it.
      delete jsonSchema.id;
      // Without an example, Swagger fills in a random date.
      if (jsonSchema.format === 'date') jsonSchema.examples = ['2026-12-29'];
    },
  }) as Json & { $defs?: Json };
  const relink = (value: unknown) => JSON.parse(JSON.stringify(value).replaceAll('#/$defs/', '#/components/schemas/'));
  for (const [id, definition] of Object.entries($defs)) shared[id] = relink(definition);
  return relink(rest);
}

const json = (schema: Json) => ({ content: { 'application/json': { schema } } });

function describe(endpoint: Endpoint, shared: Json): Json {
  const { method, path, tag, summary, details, body, query = {}, reply, isPublic } = endpoint;
  const failure = (description: string) => ({ description, ...json({ $ref: '#/components/schemas/Error' }) });
  const changes = method !== 'GET';
  return {
    tags: [tag],
    summary,
    description: details,
    operationId: `${method.toLowerCase()}${path.replace(/[{}]/g, '').replace(/[/-](\w)/g, (_, letter: string) => letter.toUpperCase())}`,
    security: isPublic ? [] : undefined,
    parameters: [
      ...(path.includes('{id}') ? [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] : []),
      ...Object.entries(query).map(([name, { schema, description }]) => ({
        name, in: 'query', required: false, description, schema: toSchema(schema, 'input', shared),
      })),
    ],
    requestBody: body && { required: true, ...json(toSchema(body, 'input', shared)) },
    responses: {
      200: { description: 'Done', ...json(toSchema(reply, 'output', shared)) },
      ...(body || Object.keys(query).length > 0 || changes ? { 400: failure('The request breaks a rule. The message says which.') } : {}),
      ...(isPublic && !body ? {} : { 401: failure(isPublic ? 'Wrong PIN' : 'Not signed in') }),
      ...(isPublic ? {} : { 403: failure('Your role may not do this, or the license has expired') }),
      ...(path.includes('{id}') && !isPublic ? { 404: failure('Not found in this hospital') } : {}),
    },
  };
}

/** The whole API in the OpenAPI format, which Swagger and other tools read. */
export function openApiDocument(): Json {
  const schemas: Json = {};
  schemas.Error = toSchema(z.object(errorReply.shape), 'output', schemas);
  const paths: Record<string, Json> = {};
  for (const endpoint of endpoints) {
    (paths[endpoint.path] ??= {})[endpoint.method.toLowerCase()] = describe(endpoint, schemas);
  }
  return JSON.parse(
    JSON.stringify({
      openapi: '3.1.0',
      info: {
        title: 'Hospital Management System API',
        version: '1.0.0',
        description: [
          'Everything the app can do, for connecting other software.',
          '**"Try it out" is real.** It reads and changes the data of the hospital you are signed in to.',
          'To start, open the app in this browser and sign in, or use **Sign in** below. A cookie then signs every request.',
          'Each hospital only sees its own data. What you may do depends on your role.',
        ].join('\n\n'),
      },
      servers: [{ url: '/api' }],
      security: [{ session: [] }],
      tags: [...new Set(endpoints.map((endpoint) => endpoint.tag))].map((name) => ({ name })),
      paths,
      components: {
        schemas,
        securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'hms_session', description: 'Set by signing in' } },
      },
    })
  );
}
