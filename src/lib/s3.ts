import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import path from 'path';

const endpoint = process.env.S3_ENDPOINT || undefined;
const region = process.env.S3_REGION || 'us-east-1';
const bucket = process.env.S3_BUCKET || 'clauseguard-uploads';
const localRoot = process.env.LOCAL_STORAGE_DIR || path.join(process.cwd(), '.local_storage');

function useLocalStorage(): boolean {
  if ((process.env.STORAGE_BACKEND ?? '').toLowerCase() === 'local') return true;
  const hasCredentials = Boolean(process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
  return !hasCredentials;
}

function localPathForKey(key: string): string {
  const safe = key.replace(/\.\./g, '');
  return path.join(localRoot, safe);
}

async function ensureLocalDir(filePath: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
}

export const s3 = new S3Client({
  region,
  ...(endpoint && {
    endpoint,
    forcePathStyle: true,
  }),
  credentials: process.env.S3_ACCESS_KEY_ID
    ? {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      }
    : undefined,
});

export async function uploadBuffer(key: string, body: Buffer, contentType: string): Promise<void> {
  if (useLocalStorage()) {
    const filePath = localPathForKey(key);
    await ensureLocalDir(filePath);
    await writeFile(filePath, body);
    return;
  }
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    })
  );
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  if (useLocalStorage()) {
    const filePath = localPathForKey(key);
    return readFile(filePath);
  }
  const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const chunks: Uint8Array[] = [];
  if (!res.Body) throw new Error('Empty body');
  for await (const chunk of res.Body as any) chunks.push(chunk);
  return Buffer.concat(chunks);
}

export async function deleteObject(key: string): Promise<void> {
  if (useLocalStorage()) {
    const filePath = localPathForKey(key);
    await rm(filePath, { force: true });
    return;
  }
  await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export async function getPresignedUploadUrl(key: string, contentType: string): Promise<string> {
  if (useLocalStorage()) {
    throw new Error('Presigned uploads are unavailable in local storage mode');
  }
  const cmd = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });
  return getSignedUrl(s3, cmd, { expiresIn: 3600 });
}
