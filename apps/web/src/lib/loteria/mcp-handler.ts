import {
  LotteryValidationError,
  validateBatch,
  validateNumber,
  type LotteryEntryInput,
  type LotterySnapshot,
} from './engine';

export const MCP_SUPPORTED_PROTOCOLS = [
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
] as const;

export const MCP_DEFAULT_PROTOCOL = '2025-03-26';

export const MCP_SERVER_INFO = {
  name: 'agentrepo-loteria',
  version: '1.0.0',
} as const;

const MCP_INSTRUCTIONS =
  'Consulta de solo lectura para la Lotería de Navidad 2026 de España. ' +
  'Conserva siempre los ceros iniciales en números de 5 cifras. ' +
  'Si el estado es pending o source_unavailable, nunca anuncies 0 €; ' +
  'reserva "Sin premio" solo para no_prize con final=true. ' +
  'Indica siempre si el resultado es provisional o definitivo, la fuente, la hora y el donativo o recargo si existe.';

const ALLOWED_HOSTS = new Set([
  'agentrepo.dev',
  'www.agentrepo.dev',
  'localhost',
  '127.0.0.1',
]);

const ALLOWED_ORIGINS = new Set([
  'https://agentrepo.dev',
  'https://www.agentrepo.dev',
  'https://muse.ai',
  'https://claude.ai',
  'https://chatgpt.com',
]);

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export const LOTERIA_MCP_TOOLS = [
  {
    name: 'validar_numero',
    title: 'Validar número de Lotería de Navidad',
    description:
      'Comprueba un número de 5 cifras de la Lotería de Navidad 2026 con importe jugado y pagado (separando donativo o recargo y retención fiscal estimada). Solo lectura.',
    inputSchema: {
      type: 'object',
      properties: {
        numero: {
          type: 'string',
          pattern: '^[0-9]{5}$',
          description: 'Número de 5 cifras conservando ceros iniciales, por ejemplo "03842".',
        },
        importe_jugado: {
          type: 'string',
          default: '20',
          description: 'Importe jugado en euros (por ejemplo "20" para un décimo o "2.40" para una participación).',
        },
        importe_pagado: {
          type: 'string',
          description: 'Importe total pagado en euros si incluye donativo o recargo (por ejemplo "3.00"). Opcional.',
        },
      },
      required: ['numero'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'validar_numeros',
    title: 'Validar lote de participaciones de Lotería de Navidad',
    description:
      'Comprueba entre 1 y 100 décimos o participaciones de la Lotería de Navidad 2026 en un solo lote, devolviendo premios, donativos, retención fiscal y total neto conocido. Solo lectura.',
    inputSchema: {
      type: 'object',
      properties: {
        participaciones: {
          type: 'array',
          minItems: 1,
          maxItems: 100,
          description: 'Lista de décimos o participaciones a comprobar.',
          items: {
            type: 'object',
            properties: {
              number: {
                type: 'string',
                pattern: '^[0-9]{5}$',
                description: 'Número de 5 cifras con ceros iniciales.',
              },
              played: {
                type: 'string',
                default: '20',
                description: 'Importe jugado en euros.',
              },
              paid: {
                type: 'string',
                description: 'Importe pagado en euros (opcional).',
              },
            },
            required: ['number'],
            additionalProperties: false,
          },
        },
      },
      required: ['participaciones'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
] as const;

export function isAllowedMcpHost(hostHeader: string | null): boolean {
  if (!hostHeader) return false;
  const hostname = hostHeader.split(':')[0]?.trim().toLowerCase() ?? '';
  return ALLOWED_HOSTS.has(hostname);
}

export function isAllowedMcpOrigin(originHeader: string | null): boolean {
  if (!originHeader) return true;
  const trimmed = originHeader.trim();
  if (ALLOWED_ORIGINS.has(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

function normalizeEntry(raw: unknown): LotteryEntryInput {
  if (!raw || typeof raw !== 'object') {
    throw new LotteryValidationError('Participación inválida');
  }
  const obj = raw as Record<string, unknown>;
  const numVal = obj.number ?? obj.numero;
  const playedVal = obj.played ?? obj.importe_jugado;
  const paidVal = obj.paid ?? obj.importe_pagado;

  return {
    number: typeof numVal === 'string' ? numVal : '',
    played:
      playedVal === undefined || playedVal === null
        ? '20'
        : String(playedVal),
    paid:
      paidVal === undefined || paidVal === null || paidVal === ''
        ? undefined
        : String(paidVal),
  };
}

function handleToolCall(
  params: Record<string, unknown> | undefined,
  snapshot: LotterySnapshot | null,
): {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: unknown;
  isError?: boolean;
} {
  const name = typeof params?.name === 'string' ? params.name : '';
  const args =
    params?.arguments && typeof params.arguments === 'object'
      ? (params.arguments as Record<string, unknown>)
      : {};

  try {
    if (name === 'validar_numero') {
      const entry = normalizeEntry(args);
      const res = validateNumber(entry, snapshot);
      return {
        content: [{ type: 'text', text: JSON.stringify(res) }],
        structuredContent: res,
      };
    }

    if (name === 'validar_numeros') {
      const list = Array.isArray(args.participaciones)
        ? args.participaciones
        : Array.isArray(args.tickets)
          ? args.tickets
          : null;
      if (!list) {
        throw new LotteryValidationError(
          'Debes enviar una lista "participaciones" con entre 1 y 100 elementos',
        );
      }
      const entries = list.map((item) => normalizeEntry(item));
      const res = validateBatch(entries, snapshot);
      return {
        content: [{ type: 'text', text: JSON.stringify(res) }],
        structuredContent: res,
      };
    }

    return {
      isError: true,
      content: [{ type: 'text', text: `Herramienta desconocida: ${name}` }],
    };
  } catch (err) {
    const message =
      err instanceof LotteryValidationError
        ? err.message
        : 'Error al validar la consulta';
    return {
      isError: true,
      content: [{ type: 'text', text: message }],
    };
  }
}

export function handleMcpJsonRpc(
  req: JsonRpcRequest,
  snapshot: LotterySnapshot | null,
): JsonRpcResponse | null {
  if (!req || typeof req !== 'object' || req.jsonrpc !== '2.0') {
    return {
      jsonrpc: '2.0',
      id: req?.id ?? null,
      error: { code: -32600, message: 'Invalid Request' },
    };
  }

  const isNotification = req.id === undefined;
  const id = req.id ?? null;
  const method = typeof req.method === 'string' ? req.method : '';

  if (method.startsWith('notifications/')) {
    return null;
  }

  if (method === 'initialize') {
    const requested =
      typeof req.params?.protocolVersion === 'string'
        ? req.params.protocolVersion
        : MCP_DEFAULT_PROTOCOL;
    const protocolVersion = (
      MCP_SUPPORTED_PROTOCOLS as readonly string[]
    ).includes(requested)
      ? requested
      : MCP_DEFAULT_PROTOCOL;

    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: MCP_SERVER_INFO,
        instructions: MCP_INSTRUCTIONS,
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: LOTERIA_MCP_TOOLS },
    };
  }

  if (method === 'tools/call') {
    const toolResult = handleToolCall(req.params, snapshot);
    return {
      jsonrpc: '2.0',
      id,
      result: toolResult,
    };
  }

  if (isNotification) {
    return null;
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}
