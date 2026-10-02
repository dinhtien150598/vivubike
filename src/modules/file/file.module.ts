import { imageFileFilter } from '@common/utils/file-uploading';
import { MAX_SIZE_FILE } from './file.constant';
import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';
import File from './entities/file.entity';
import { FileAdminController } from './file-admin.controller';
import { FileController } from './file.controller';
import { FileService } from './file.service';
import { FirebaseStorage } from '@shared/firebase/firebase-storage';
const UPLOAD_FOLDER = process.env.UPLOAD_FOLDER;

@Module({
  imports: [
    TypeOrmModule.forFeature([File]),
    MulterModule.register({
      dest: `./${UPLOAD_FOLDER}`,
      limits: {
        fileSize: MAX_SIZE_FILE,
      },
      fileFilter: imageFileFilter,
    }),
  ],
  controllers: [FileController, FileAdminController],
  providers: [FileService, FirebaseStorage],
  exports: [FileService, FirebaseStorage],
})
export class FileModule {}
