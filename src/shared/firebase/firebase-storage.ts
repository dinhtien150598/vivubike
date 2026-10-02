import { Injectable, Logger } from '@nestjs/common';
import { getApps } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';

const FIREBASE_PUBLIC_URL_PREFIX = 'https://storage.googleapis.com/';

// firebase-admin's storage namespace doesn't re-export the Bucket
// type — derive it instead of importing from @google-cloud/storage.
type StorageBucket = ReturnType<ReturnType<typeof getStorage>['bucket']>;

/**
 * Thin wrapper over Firebase Storage for the file module.
 * Objects are uploaded public-read (matching the previous public
 * GET /file/:imgPath behavior); the returned URL is constructed
 * directly because the bundled @google-cloud/storage version
 * lacks a reliable publicUrl().
 */
@Injectable()
export class FirebaseStorage {
  private logger = new Logger(FirebaseStorage.name);

  private bucket: StorageBucket | null = null;

  private getBucket(): StorageBucket {
    if (!this.bucket) {
      if (!getApps().length) {
        throw new Error(
          'Firebase is not initialized — set UPLOAD_DRIVER=local or provide serviceAccountKey.json',
        );
      }
      this.bucket = getStorage().bucket(
        process.env.FIREBASE_STORAGE_BUCKET || undefined,
      );
    }
    return this.bucket;
  }

  static publicUrl(bucketName: string, objectPath: string): string {
    return `${FIREBASE_PUBLIC_URL_PREFIX}${bucketName}/${objectPath}`;
  }

  static prefix(): string {
    return FIREBASE_PUBLIC_URL_PREFIX;
  }

  static isFirebaseUrl(url: string | null | undefined): boolean {
    return !!url && url.startsWith(FIREBASE_PUBLIC_URL_PREFIX);
  }

  async uploadBuffer(
    buffer: Buffer,
    objectPath: string,
    contentType: string,
  ): Promise<string> {
    const bucket = this.getBucket();
    const file = bucket.file(objectPath);
    await file.save(buffer, {
      contentType,
      resumable: false,
      public: true,
      metadata: {
        cacheControl: 'public, max-age=31536000',
      },
    });
    await file.makePublic().catch((error) => {
      this.logger.warn(
        `makePublic failed for ${objectPath} (object may already be public): ${error?.message}`,
      );
    });
    return FirebaseStorage.publicUrl(bucket.name, objectPath);
  }

  async delete(objectPath: string): Promise<void> {
    await this.getBucket()
      .file(objectPath)
      .delete()
      .catch(() => {
        // Best-effort: the DB row is the source of truth.
      });
  }
}
