import { describe, expect, it } from 'vitest';
import {
  LotteryValidationError,
  validateBatch,
  validateNumber,
  type LotterySnapshot,
} from './engine';

const SAMPLE_SNAPSHOT: LotterySnapshot = {
  year: 2026,
  verified: true,
  complete: false,
  source: 'https://www.loteriasyapuestas.es/',
  updated_at: '2026-12-22T10:42:00Z',
  prizes: [
    { number: '11076', kind: 'first' },
    { number: '41078', kind: 'second' },
    { number: '83256', kind: 'fourth' },
  ],
};

describe('loteria engine', () => {
  it('calculates proportional prize, donation, tax and net for a share', () => {
    const r = validateNumber(
      { number: '11076', played: '2.40', paid: '3.00' },
      SAMPLE_SNAPSHOT,
    );
    expect(r.status).toBe('prize_confirmed');
    expect(r.gross).toBe('48000.00');
    expect(r.estimatedTax).toBe('8640.00');
    expect(r.net).toBe('39360.00');
    expect(r.donationOrFee).toBe('0.60');
    expect(r.final).toBe(false);
  });

  it('accumulates approximation and hundred for adjacent number', () => {
    const r = validateNumber({ number: '11077' }, SAMPLE_SNAPSHOT);
    expect(r.status).toBe('prize_confirmed');
    expect(r.gross).toBe('2100.00');
    expect(r.estimatedTax).toBe('0.00');
    expect(r.net).toBe('2100.00');
  });

  it('keeps non-winning numbers as pending while draw is incomplete', () => {
    const r = validateNumber({ number: '99999' }, SAMPLE_SNAPSHOT);
    expect(r.status).toBe('pending');
    expect(r.gross).toBeNull();
    expect(r.net).toBeNull();
  });

  it('returns pending when snapshot is not verified', () => {
    const r = validateNumber(
      { number: '11076' },
      { ...SAMPLE_SNAPSHOT, verified: false },
    );
    expect(r.status).toBe('pending');
    expect(r.gross).toBeNull();
  });

  it('rejects malformed numbers and paid < played', () => {
    expect(() =>
      validateNumber({ number: '1076' }, SAMPLE_SNAPSHOT),
    ).toThrow(LotteryValidationError);
    expect(() =>
      validateNumber(
        { number: '11076', played: '3.00', paid: '2.40' },
        SAMPLE_SNAPSHOT,
      ),
    ).toThrow(LotteryValidationError);
  });

  it('computes batch knownNet consistently across multiple entries', () => {
    const batch = validateBatch(
      [
        { number: '11076', played: '2.40', paid: '3.00' },
        { number: '11077', played: '20' },
        { number: '99999', played: '20' },
      ],
      SAMPLE_SNAPSHOT,
    );
    expect(batch.knownNet).toBe('41460.00');
    expect(batch.final).toBe(false);
  });
});
