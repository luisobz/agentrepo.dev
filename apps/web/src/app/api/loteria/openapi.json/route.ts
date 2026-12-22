import { NextResponse } from 'next/server';

const OPENAPI_SPEC = {
  openapi: '3.1.0',
  info: {
    title: 'AgentRepo Lotería de Navidad 2026 API',
    version: '1.0.0',
    description:
      'API pública de solo lectura para comprobar décimos y participaciones de la Lotería de Navidad 2026 de España, separando donativos y retención fiscal estimada.',
  },
  servers: [{ url: 'https://agentrepo.dev' }],
  paths: {
    '/api/loteria/results': {
      get: {
        operationId: 'getLoteriaResults',
        summary: 'Obtener snapshot actual de premios confirmados 2026',
        responses: {
          '200': {
            description: 'Snapshot de resultados de la Lotería de Navidad 2026',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
        },
      },
    },
    '/api/loteria/validate': {
      post: {
        operationId: 'validateLoteriaTickets',
        summary: 'Validar entre 1 y 100 décimos o participaciones',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['items'],
                properties: {
                  items: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 100,
                    items: {
                      type: 'object',
                      required: ['number'],
                      properties: {
                        number: {
                          type: 'string',
                          pattern: '^[0-9]{5}$',
                          description:
                            'Número de 5 cifras conservando ceros iniciales.',
                        },
                        played: {
                          type: 'string',
                          default: '20',
                          description: 'Importe jugado en euros.',
                        },
                        paid: {
                          type: 'string',
                          description:
                            'Importe pagado en euros si incluye donativo o recargo.',
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Resultado detallado por participación y neto conocido',
            content: {
              'application/json': {
                schema: { type: 'object' },
              },
            },
          },
          '422': {
            description: 'Error de validación en números o importes',
          },
        },
      },
    },
  },
} as const;

export async function GET() {
  return NextResponse.json(OPENAPI_SPEC, {
    headers: { 'Cache-Control': 'public, max-age=300' },
  });
}
