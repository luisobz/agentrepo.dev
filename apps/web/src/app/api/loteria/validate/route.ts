import { NextResponse } from 'next/server';
import {
  loadLotterySnapshot,
  LotteryValidationError,
  validateBatch,
  type LotteryEntryInput,
} from '../../../../lib/loteria/engine';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Cuerpo JSON inválido' },
      { status: 400 },
    );
  }

  const items: LotteryEntryInput[] = Array.isArray(body)
    ? body
    : typeof body === 'object' &&
        body !== null &&
        'items' in body &&
        Array.isArray((body as { items: unknown }).items)
      ? ((body as { items: LotteryEntryInput[] }).items)
      : [];

  try {
    const snapshot = await loadLotterySnapshot();
    const result = validateBatch(items, snapshot);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    if (err instanceof LotteryValidationError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    return NextResponse.json(
      { error: 'No se pudo comprobar en este momento' },
      { status: 500 },
    );
  }
}
