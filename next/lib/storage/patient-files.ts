import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { validatePatientFileIntent } from "@/lib/patient-files/policy.mjs";
import { PATIENT_UPLOAD_URL_TTL_SECONDS } from "@/lib/patient-files/direct-upload.mjs";

const PATIENT_FILE_KEY =
  /^patient-files\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|png|gif|webp|pdf)$/i;
const allowedExtensions = new Set(["jpg", "png", "gif", "webp", "pdf"]);

let client: S3Client | undefined;

function r2PatientFilesClient(): S3Client {
  const bucket = process.env.PATIENT_R2_BUCKET;
  if (
    !process.env.R2_ENDPOINT ||
    !bucket ||
    bucket === process.env.R2_BUCKET ||
    !process.env.PATIENT_R2_ACCESS_KEY_ID ||
    !process.env.PATIENT_R2_SECRET_ACCESS_KEY
  ) {
    throw new Error("Private patient-file storage is not configured separately from product storage");
  }

  client ??= new S3Client({
    endpoint: process.env.R2_ENDPOINT,
    region: "auto",
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.PATIENT_R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.PATIENT_R2_SECRET_ACCESS_KEY,
    },
  });
  return client;
}

function patientBucket(): string {
  const bucket = process.env.PATIENT_R2_BUCKET;
  if (!bucket || bucket === process.env.R2_BUCKET) {
    throw new Error("A separate patient-file R2 bucket is required");
  }
  return bucket;
}

export function isPatientFileObjectKey(key: string): boolean {
  return PATIENT_FILE_KEY.test(key);
}

export function patientFileObjectKey(id: string, extension: string): string {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
    !allowedExtensions.has(extension)
  ) {
    throw new Error("Invalid patient-file object key");
  }
  return `patient-files/${id}.${extension}`;
}

export function patientFileStorageConfigured(): boolean {
  return Boolean(
    process.env.R2_ENDPOINT &&
      process.env.PATIENT_R2_BUCKET &&
      process.env.PATIENT_R2_BUCKET !== process.env.R2_BUCKET &&
      process.env.PATIENT_R2_ACCESS_KEY_ID &&
      process.env.PATIENT_R2_SECRET_ACCESS_KEY,
  );
}

export async function checkPatientFileStorageAccess(): Promise<void> {
  await r2PatientFilesClient().send(
    new HeadBucketCommand({ Bucket: patientBucket() }),
  );
}

export async function putPatientFile(
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  if (!isPatientFileObjectKey(key)) throw new Error("Invalid patient-file object key");
  await r2PatientFilesClient().send(
    new PutObjectCommand({
      Bucket: patientBucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, no-store",
    }),
  );
}

export async function presignPatientFileUpload(
  key: string,
  contentType: string,
  size: number,
  expiresIn: number = PATIENT_UPLOAD_URL_TTL_SECONDS,
): Promise<string> {
  if (
    !isPatientFileObjectKey(key) ||
    !validatePatientFileIntent(contentType, size) ||
    expiresIn !== PATIENT_UPLOAD_URL_TTL_SECONDS
  ) {
    throw new Error("Invalid patient-file upload request");
  }

  return getSignedUrl(
    r2PatientFilesClient(),
    new PutObjectCommand({
      Bucket: patientBucket(),
      Key: key,
      ContentType: contentType,
      ContentLength: size,
    }),
    {
      expiresIn,
      signableHeaders: new Set(["content-length", "content-type"]),
    },
  );
}

export async function getPrivatePatientFile(key: string) {
  if (!isPatientFileObjectKey(key)) return null;
  return r2PatientFilesClient().send(
    new GetObjectCommand({ Bucket: patientBucket(), Key: key }),
  );
}

export async function inspectPatientFile(
  key: string,
): Promise<{ contentType?: string; contentLength?: number } | null> {
  if (!isPatientFileObjectKey(key)) return null;
  const object = await r2PatientFilesClient().send(
    new HeadObjectCommand({ Bucket: patientBucket(), Key: key }),
  );
  return {
    contentType: object.ContentType,
    contentLength: object.ContentLength,
  };
}

export async function readPatientFileBytes(
  key: string,
  maxBytes: number,
): Promise<Uint8Array | null> {
  if (!isPatientFileObjectKey(key) || !Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    return null;
  }

  const object = await getPrivatePatientFile(key);
  if (!object?.Body) return null;

  const reader = object.Body.transformToWebStream().getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (received !== maxBytes) return null;
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function deletePatientFile(key: string): Promise<void> {
  if (!isPatientFileObjectKey(key)) throw new Error("Invalid patient-file object key");
  await r2PatientFilesClient().send(
    new DeleteObjectCommand({ Bucket: patientBucket(), Key: key }),
  );
}

export async function listPatientFileObjects(): Promise<
  { key: string; lastModified: Date | undefined }[]
> {
  const objects: { key: string; lastModified: Date | undefined }[] = [];
  let continuationToken: string | undefined;

  do {
    const page = await r2PatientFilesClient().send(
      new ListObjectsV2Command({
        Bucket: patientBucket(),
        Prefix: "patient-files/",
        ContinuationToken: continuationToken,
      }),
    );
    for (const object of page.Contents ?? []) {
      if (object.Key && isPatientFileObjectKey(object.Key)) {
        objects.push({ key: object.Key, lastModified: object.LastModified });
      }
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);

  return objects;
}
