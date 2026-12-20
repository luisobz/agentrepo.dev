import { createHash, createHmac } from 'node:crypto';
import { DomainError } from '@agentrepo/domain';

export type MediaFolder = 'blog' | 'skills' | 'agents';
export type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp';

export interface R2MediaConfig {
  accountId: string;
  bucket: string;
  publicUrl: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface UploadImageInput {
  folder: MediaFolder;
  filename: string;
  contentType: AllowedImageMime;
  bytes: Uint8Array;
}

export interface UploadedImage {
  key: string;
  url: string;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const EXT_BY_MIME: Record<AllowedImageMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export class MediaUploadError extends DomainError {
  readonly code = 'MEDIA_UPLOAD_ERROR';

  constructor(message: string) {
    super(message);
    this.name = 'MediaUploadError';
  }
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function sanitizeBaseName(filename: string): string {
  const dot = filename.lastIndexOf('.');
  const withoutExt = dot > 0 ? filename.slice(0, dot) : filename;
  const normalized = withoutExt
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
  let slug = '';
  let prevDash = false;
  for (const ch of normalized) {
    const isAlphaNum =
      (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9');
    if (isAlphaNum) {
      slug += ch;
      prevDash = false;
    } else if (slug.length > 0 && !prevDash) {
      slug += '-';
      prevDash = true;
    }
    if (slug.length >= 60) break;
  }
  while (slug.endsWith('-')) {
    slug = slug.slice(0, -1);
  }
  return slug || 'image';
}

function matchesMagicBytes(
  bytes: Uint8Array,
  contentType: AllowedImageMime,
): boolean {
  if (bytes.length < 12) return false;
  if (contentType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (contentType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  return (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

/**
 * Uploads validated images directly to Cloudflare R2 via S3 SigV4 using
 * Node's built-in crypto and fetch (no external SDK dependency).
 */
export class R2MediaStorageService {
  private readonly host: string;
  private readonly publicBase: string;

  constructor(
    private readonly config: R2MediaConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.host = `${config.accountId}.r2.cloudflarestorage.com`;
    let base = config.publicUrl;
    while (base.endsWith('/')) {
      base = base.slice(0, -1);
    }
    this.publicBase = base;
  }

  async uploadImage(input: UploadImageInput): Promise<UploadedImage> {
    if (input.bytes.byteLength === 0) {
      throw new MediaUploadError('Image payload is empty');
    }
    if (input.bytes.byteLength > MAX_IMAGE_BYTES) {
      throw new MediaUploadError('Image exceeds the 2 MB limit');
    }
    if (!matchesMagicBytes(input.bytes, input.contentType)) {
      throw new MediaUploadError(
        'Image bytes do not match the declared content type',
      );
    }

    const payloadHash = sha256Hex(input.bytes);
    const shortHash = payloadHash.slice(0, 10);
    const baseName = sanitizeBaseName(input.filename);
    const ext = EXT_BY_MIME[input.contentType];
    const key = `${input.folder}/${baseName}-${shortHash}.${ext}`;
    const canonicalUri = `/${this.config.bucket}/${key}`;

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const scope = `${dateStamp}/auto/s3/aws4_request`;

    const canonicalHeaders =
      `content-type:${input.contentType}\n` +
      `host:${this.host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

    const canonicalRequest = [
      'PUT',
      canonicalUri,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      scope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${this.config.secretAccessKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, 'auto');
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = createHmac('sha256', kSigning)
      .update(stringToSign, 'utf8')
      .digest('hex');

    const authorization =
      `AWS4-HMAC-SHA256 Credential=${this.config.accessKeyId}/${scope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const response = await this.fetchImpl(`https://${this.host}${canonicalUri}`, {
      method: 'PUT',
      headers: {
        'Content-Type': input.contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: authorization,
      },
      body: Buffer.from(input.bytes),
    });

    if (!response.ok) {
      throw new MediaUploadError(
        `R2 upload failed with HTTP ${response.status}`,
      );
    }

    return {
      key,
      url: `${this.publicBase}/${key}`,
    };
  }
}
