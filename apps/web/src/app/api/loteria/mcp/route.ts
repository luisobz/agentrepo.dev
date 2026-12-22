import { NextResponse } from 'next/server';
import { loadLotterySnapshot } from '../../../../lib/loteria/engine';
import {
  handleMcpJsonRpc,
  isAllowedMcpHost,
  isAllowedMcpOrigin,
  MCP_DEFAULT_PROTOCOL,
  type JsonRpcRequest,
  type JsonRpcResponse,
} from '../../../../lib/loteria/mcp-handler';

const CORS_HEADERS = {
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
  'Cache-Control': 'no-store',
  'MCP-Protocol-Version': MCP_DEFAULT_PROTOCOL,
};

export async function OPTIONS(request: Request) {
  const origin = request.headers.get('origin');
  if (!isAllowedMcpOrigin(origin)) {
    return new NextResponse(null, { status: 403 });
  }
  const headers: Record<string, string> = { ...CORS_HEADERS };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return new NextResponse(null, { status: 204, headers });
}

export async function GET() {
  return NextResponse.json(
    {
      error:
        'Streamable HTTP stateless endpoint: use POST with JSON-RPC 2.0 payloads.',
    },
    {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: 'POST, OPTIONS' },
    },
  );
}

export async function DELETE() {
  return new NextResponse(null, {
    status: 405,
    headers: { ...CORS_HEADERS, Allow: 'POST, OPTIONS' },
  });
}

export async function POST(request: Request) {
  const host = request.headers.get('host');
  const origin = request.headers.get('origin');

  if (!isAllowedMcpHost(host) || !isAllowedMcpOrigin(origin)) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: 'Forbidden host or origin' },
      },
      { status: 403, headers: CORS_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error' },
      },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const headers: Record<string, string> = { ...CORS_HEADERS };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  const requests = Array.isArray(body)
    ? (body as JsonRpcRequest[])
    : [body as JsonRpcRequest];

  if (requests.length === 0 || requests.length > 20) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid batch size' },
      },
      { status: 400, headers },
    );
  }

  const needsSnapshot = requests.some((r) => r?.method === 'tools/call');
  const snapshot = needsSnapshot ? await loadLotterySnapshot() : null;

  const responses: JsonRpcResponse[] = [];
  for (const rpcReq of requests) {
    const rpcRes = handleMcpJsonRpc(rpcReq, snapshot);
    if (rpcRes !== null) {
      responses.push(rpcRes);
    }
  }

  if (responses.length === 0) {
    return new NextResponse(null, { status: 202, headers });
  }

  return NextResponse.json(Array.isArray(body) ? responses : responses[0], {
    status: 200,
    headers,
  });
}
