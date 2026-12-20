import { describe, expect, it, vi } from 'vitest';
import { appRouter } from './_app';
import type { TRPCContext } from '../trpc';

function makeContext(overrides: Partial<TRPCContext> = {}): TRPCContext {
  return {
    isAdmin: false,
    clientIp: '127.0.0.1',
    adminAuth: {} as TRPCContext['adminAuth'],
    catalog: {} as TRPCContext['catalog'],
    globalSearch: {} as TRPCContext['globalSearch'],
    portfolio: {} as TRPCContext['portfolio'],
    playground: {} as TRPCContext['playground'],
    ...overrides,
  };
}

describe('mediaRouter', () => {
  it('rejects unauthenticated uploads', async () => {
    const caller = appRouter.createCaller(makeContext({ isAdmin: false }));
    await expect(
      caller.media.admin.upload({
        folder: 'blog',
        filename: 'cover.png',
        contentType: 'image/png',
        base64: Buffer.from('0123456789abcdef').toString('base64'),
      }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });

  it('uploads via mediaStorage for authenticated admins', async () => {
    const uploadImage = vi.fn().mockResolvedValue({
      key: 'blog/cover-abc1234567.png',
      url: 'https://media.agentrepo.dev/blog/cover-abc1234567.png',
    });
    const caller = appRouter.createCaller(
      makeContext({ isAdmin: true, mediaStorage: { uploadImage } }),
    );
    const result = await caller.media.admin.upload({
      folder: 'blog',
      filename: 'cover.png',
      contentType: 'image/png',
      base64: Buffer.from('0123456789abcdef').toString('base64'),
    });

    expect(result.url).toBe(
      'https://media.agentrepo.dev/blog/cover-abc1234567.png',
    );
    expect(uploadImage).toHaveBeenCalledTimes(1);
  });
});
