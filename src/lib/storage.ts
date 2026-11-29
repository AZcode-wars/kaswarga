import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const NEON_BUCKET = 'uploads';

function isNeonStorageConfigured(): boolean {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY
  );
}

function getS3Client(): S3Client {
  return new S3Client({
    forcePathStyle: true,
    region: process.env.AWS_REGION || 'us-east-1',
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
  });
}

function guessContentType(ext: string, fallback?: string): string {
  if (fallback && fallback.startsWith('image/')) return fallback;
  switch (ext) {
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    default:
      return 'image/jpeg';
  }
}

export async function saveReceiptFile(file: File): Promise<string> {
  const originalExt = path.extname(file.name).toLowerCase();
  const ext = ALLOWED_EXTENSIONS.has(originalExt) ? originalExt : '.jpg';
  const filename = `receipt-${crypto.randomUUID()}${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isNeonStorageConfigured()) {
    const key = `receipts/${filename}`;
    const s3 = getS3Client();
    await s3.send(
      new PutObjectCommand({
        Bucket: NEON_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: guessContentType(ext, file.type),
      })
    );
    return `/api/receipts/${key}`;
  }

  // Fallback lokal jika S3/Neon Object Storage belum dikonfigurasi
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
