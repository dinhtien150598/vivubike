import { Injectable, Logger } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_PUBLIC_PATH = '/storage/v1/object/public/';

/**
 * Supabase Storage wrapper for the file module. Objects go into a
 * public bucket (matching the historical behavior of publicly-served
 * uploads); the returned URL is the deterministic public object URL.
 *
 * Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (service role —
 * server-side uploads bypass RLS). The bucket is created public on
 * first use, so a fresh Supabase project needs no manual setup.
 */
@Injectable()
export class SupabaseStorage {
  private logger = new Logger(SupabaseStorage.name);

  private client: SupabaseClient | null = null;
  private bucketReady = false;

  private get bucket(): string {
    return process.env.SUPABASE_STORAGE_BUCKET || 'vivubike';
  }

  static publicUrl(
    supabaseUrl: string,
    bucket: string,
    objectPath: string,
  ): string {
    return `${supabaseUrl}${SUPABASE_PUBLIC_PATH}${bucket}/${objectPath}`;
  }

  static isSupabaseUrl(url: string | null | undefined): boolean {
    return !!url && url.includes(SUPABASE_PUBLIC_PATH);
  }

  /** True when the env has everything needed to talk to Supabase. */
  get configured(): boolean {
    return !!(
      process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    );
  }

  private getClient(): SupabaseClient {
    if (!this.client) {
      const url = process.env.SUPABASE_URL;
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!url || !key) {
        throw new Error(
          'Supabase is not configured — set UPLOAD_DRIVER=local or provide SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY',
        );
      }
      this.client = createClient(url, key, {
        auth: { persistSession: false },
      });
    }
    return this.client;
  }

  /** Creates the public bucket once per process (idempotent). */
  private async ensureBucket(): Promise<void> {
    if (this.bucketReady) return;
    const client = this.getClient();
    const { error } = await client.storage.createBucket(this.bucket, {
      public: true,
    });
    if (error && !String(error.message).includes('already exists')) {
      throw error;
    }
    this.bucketReady = true;
  }

  async uploadBuffer(
    buffer: Buffer,
    objectPath: string,
    contentType: string,
  ): Promise<string> {
    await this.ensureBucket();
    const client = this.getClient();
    const { error } = await client.storage
      .from(this.bucket)
      .upload(objectPath, buffer, { contentType, upsert: true });
    if (error) {
      throw new Error(
        `Supabase upload failed for ${objectPath}: ${error.message}`,
      );
    }
    return SupabaseStorage.publicUrl(
      process.env.SUPABASE_URL!,
      this.bucket,
      objectPath,
    );
  }

  /** Best-effort delete — the DB row is the source of truth. */
  async delete(objectPath: string): Promise<void> {
    await this.getClient()
      .storage.from(this.bucket)
      .remove([objectPath])
      .then(({ error }) => {
        if (error) {
          this.logger.warn(
            `Supabase delete failed for ${objectPath}: ${error.message}`,
          );
        }
      })
      .catch(() => {});
  }
}
