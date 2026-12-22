import { NextResponse } from 'next/server';
import { loadLotterySnapshot } from '../../../../lib/loteria/engine';

export async function GET() {
  const snapshot = await loadLotterySnapshot();
  if (!snapshot) {
    return NextResponse.json(
      {
        year: 2026,
        verified: false,
        complete: false,
        source: null,
        updated_at: null,
        prizes: [],
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  return NextResponse.json(snapshot, {
    headers: { 'Cache-Control': 'public, max-age=60' },
  });
}
