import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const NEON_BUCKET = 'uploads';

function isNeonStorageConfigured(): boolean {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY
  );
}

function getKeyPrefix(): string {
  const raw = (process.env.S3_KEY_PREFIX || '').trim().replace(/^\/+|\/+$/g, '');
  return raw ? `${raw}/` : '';
}

function getS3Client(): S3Client {
  return new S3Client({
    forcePathStyle: true,
    region: process.env.AWS_REGION || 'us-east-1',
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
  });
}

function detectImageType(
  buffer: Buffer
): { ext: string; contentType: string } | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', contentType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', contentType: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', contentType: 'image/webp' };
  }

  return null;
}

export async function saveReceiptFile(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(buffer);
  if (!detected) {
    throw new Error(
      'Format file tidak valid. Hanya gambar JPG, PNG, atau WebP asli yang diizinkan.'
    );
  }

  const filename = `receipt-${crypto.randomUUID()}${detected.ext}`;

  if (isNeonStorageConfigured()) {
    const key = `${getKeyPrefix()}receipts/${filename}`;
    const s3 = getS3Client();
    await s3.send(
      new PutObjectCommand({
        Bucket: NEON_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: detected.contentType,
      })
    );
    return `/api/receipts/${key}`;
  }

  // Tidak izinkan fallback ke folder publik di lingkungan server / Vercel
  if (process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)) {
    throw new Error(
      'Penyimpanan objek (S3/Neon Object Storage) belum dikonfigurasi di server.'
    );
  }

  const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'receipts');
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, filename), buffer);
  return `/uploads/receipts/${filename}`;
}

export async function readReceiptObject(
  key: string
): Promise<{ body: Uint8Array; contentType: string } | null> {
  if (!isNeonStorageConfigured()) return null;

  const s3 = getS3Client();
  const res = await s3.send(
    new GetObjectCommand({
      Bucket: NEON_BUCKET,
      Key: key,
    })
  );

  if (!res.Body) return null;
  const bytes = await res.Body.transformToByteArray();
  return {
    body: bytes,
    contentType: res.ContentType || 'image/jpeg',
  };
}
