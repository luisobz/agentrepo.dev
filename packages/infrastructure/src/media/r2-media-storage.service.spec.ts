import { describe, expect, it, vi } from 'vitest';
import {
  MediaUploadError,
  R2MediaStorageService,
} from './r2-media-storage.service';

const CONFIG = {
  accountId: 'acc123',
  bucket: 'agentrepo-media',
  publicUrl: 'https://media.agentrepo.dev/',
  accessKeyId: 'key123',
  secretAccessKey: 'secret123',
};

const VALID_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe('R2MediaStorageService', () => {
  it('signs and uploads a valid PNG and returns the public media URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const service = new R2MediaStorageService(
      CONFIG,
      fetchMock as unknown as typeof fetch,
    );

    const result = await service.uploadImage({
      folder: 'blog',
      filename: 'Portada Nueva!!.PNG',
      contentType: 'image/png',
      bytes: VALID_PNG,
    });

    expect(result.key).toMatch(/^blog\/portada-nueva-[a-f0-9]{10}\.png$/);
    expect(result.url).toBe(`https://media.agentrepo.dev/${result.key}`);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      `https://acc123.r2.cloudflarestorage.com/agentrepo-media/${result.key}`,
    );
    expect(init.method).toBe('PUT');
    expect(init.headers.Authorization).toContain('AWS4-HMAC-SHA256');
  });

  it('rejects files whose bytes do not match the declared MIME type', async () => {
    const fetchMock = vi.fn();
    const service = new R2MediaStorageService(
      CONFIG,
      fetchMock as unknown as typeof fetch,
    );

    await expect(
      service.uploadImage({
        folder: 'skills',
        filename: 'fake.png',
        contentType: 'image/png',
        bytes: new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b]),
      }),
    ).rejects.toThrow(MediaUploadError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects images larger than 2 MB', async () => {
    const fetchMock = vi.fn();
    const service = new R2MediaStorageService(
      CONFIG,
      fetchMock as unknown as typeof fetch,
    );
    const oversized = new Uint8Array(2 * 1024 * 1024 + 1);
    oversized.set(VALID_PNG);

    await expect(
      service.uploadImage({
        folder: 'agents',
        filename: 'huge.png',
        contentType: 'image/png',
        bytes: oversized,
      }),
    ).rejects.toThrow(MediaUploadError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
