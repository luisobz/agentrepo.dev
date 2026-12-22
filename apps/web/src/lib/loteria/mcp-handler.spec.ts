import { describe, expect, it } from 'vitest';
import type { LotterySnapshot } from './engine';
import {
  handleMcpJsonRpc,
  isAllowedMcpHost,
  isAllowedMcpOrigin,
} from './mcp-handler';

const PROVISIONAL_SNAPSHOT: LotterySnapshot = {
  year: 2026,
  verified: true,
  complete: false,
  source: 'SELAE',
  updated_at: '2026-12-22T11:00:00+01:00',
  prizes: [{ number: '11076', kind: 'first' }],
};

describe('loteria mcp-handler', () => {
  it('validates allowed hosts and origins for DNS rebinding protection', () => {
    expect(isAllowedMcpHost('agentrepo.dev')).toBe(true);
    expect(isAllowedMcpHost('localhost:3000')).toBe(true);
    expect(isAllowedMcpHost('evil.example')).toBe(false);
    expect(isAllowedMcpOrigin(null)).toBe(true);
    expect(isAllowedMcpOrigin('https://muse.ai')).toBe(true);
    expect(isAllowedMcpOrigin('http://127.0.0.1:8137')).toBe(true);
    expect(isAllowedMcpOrigin('https://evil.example')).toBe(false);
  });

  it('handles initialize and notifications/initialized', () => {
    const init = handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-03-26' },
      },
      PROVISIONAL_SNAPSHOT,
    );
    expect(init?.error).toBeUndefined();
    expect(
      (init?.result as { serverInfo: { name: string } }).serverInfo.name,
    ).toBe('agentrepo-loteria');

    const notif = handleMcpJsonRpc(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      PROVISIONAL_SNAPSHOT,
    );
    expect(notif).toBeNull();
  });

  it('lists read-only validar_numero and validar_numeros tools', () => {
    const res = handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      PROVISIONAL_SNAPSHOT,
    );
    const tools = (
      res?.result as {
        tools: Array<{ name: string; annotations: { readOnlyHint: boolean } }>;
      }
    ).tools;
    expect(tools.map((t) => t.name)).toEqual([
      'validar_numero',
      'validar_numeros',
    ]);
    expect(tools.every((t) => t.annotations.readOnlyHint === true)).toBe(true);
  });

  it('executes validar_numero preserving leading zeros and pending state', () => {
    const res = handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'validar_numero',
          arguments: {
            numero: '03842',
            importe_jugado: '2.40',
            importe_pagado: '3',
          },
        },
      },
      PROVISIONAL_SNAPSHOT,
    );
    const payload = res?.result as {
      isError?: boolean;
      structuredContent: {
        number: string;
        status: string;
        donationOrFee: string;
        net: string | null;
      };
    };
    expect(payload.isError).toBeUndefined();
    expect(payload.structuredContent.number).toBe('03842');
    expect(payload.structuredContent.status).toBe('pending');
    expect(payload.structuredContent.donationOrFee).toBe('0.60');
    expect(payload.structuredContent.net).toBeNull();
  });

  it('executes validar_numeros for a batch with confirmed prize and pending ticket', () => {
    const res = handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'validar_numeros',
          arguments: {
            participaciones: [
              { number: '11076', played: '2.40', paid: '3.00' },
              { number: '00001', played: '20.00', paid: '20.00' },
            ],
          },
        },
      },
      PROVISIONAL_SNAPSHOT,
    );
    const payload = res?.result as {
      isError?: boolean;
      structuredContent: {
        knownNet: string;
        final: boolean;
        results: Array<{ number: string; status: string; net: string | null }>;
      };
    };
    expect(payload.isError).toBeUndefined();
    expect(payload.structuredContent.knownNet).toBe('39360.00');
    expect(payload.structuredContent.final).toBe(false);
    expect(payload.structuredContent.results[0].status).toBe('prize_confirmed');
    expect(payload.structuredContent.results[1].status).toBe('pending');
    expect(payload.structuredContent.results[1].net).toBeNull();
  });

  it('returns tool error for invalid 5-digit number', () => {
    const res = handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'validar_numero',
          arguments: { numero: '123' },
        },
      },
      PROVISIONAL_SNAPSHOT,
    );
    expect((res?.result as { isError?: boolean }).isError).toBe(true);
  });
});
