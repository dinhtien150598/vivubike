import { Module } from '@nestjs/common';
import { SupabaseStorage } from './supabase-storage';

@Module({
  providers: [SupabaseStorage],
  exports: [SupabaseStorage],
})
export class SupabaseModule {}
