import User from '@modules/user/entities/user.entity';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { List } from '@common/utils/list-response';
import { OrderBy } from '@common/utils/order-by';
import { pageParams, toList } from '@common/utils/pagination';
import { buildFileName } from '@common/utils/file-uploading';
import { Response } from 'express';
import { existsSync, unlink, writeFileSync } from 'fs';
import { lowerCase, trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { basename, join } from 'path';
import { DeleteResult, FindOperator, Raw, Repository } from 'typeorm';
import { FileDto } from './dto/file.dto';
import { ListFileDto, SortByFile } from './dto/list-file.dto';
import File from './entities/file.entity';
import { FirebaseStorage } from '@shared/firebase/firebase-storage';

const APP_URL = process.env.APP_URL;
const PORT = +process.env.PORT;
const UPLOAD_FOLDER = process.env.UPLOAD_FOLDER;

@Injectable()
export class FileService {
  private logger = new Logger(FileService.name);

  constructor(
    @InjectRepository(File)
    private fileRepository: Repository<File>,
    private readonly i18n: I18nService,
    private readonly firebaseStorage: FirebaseStorage,
  ) {}

  /**
   * 'firebase' uploads to Firebase Storage, 'local' keeps the legacy
   * on-disk behavior. Falls back to 'local' (with a warning) when the
   * Firebase credentials file is absent so the app keeps working.
   */
  get driver(): 'local' | 'firebase' {
    if (
      process.env.UPLOAD_DRIVER === 'firebase' &&
      existsSync(`${process.cwd()}/serviceAccountKey.json`)
    ) {
      return 'firebase';
    }
    if (process.env.UPLOAD_DRIVER === 'firebase') {
      this.logger.warn(
        'UPLOAD_DRIVER=firebase but serviceAccountKey.json is missing — falling back to local storage',
      );
    }
    return 'local';
  }

  async find(query: ListFileDto): Promise<List<File>> {
    const { sortBy = SortByFile.ID, orderBy = OrderBy.ASC, name } = query;

    const { page, limit, skip } = pageParams(query);

    const filters: {
      originalname?: FindOperator<string>;
    } = {};

    const nName: string = trim(name);

    if (nName) {
      filters.originalname = Raw(
        (alias: string) => `LOWER(${alias}) Like :value`,
        { value: `%${lowerCase(nName)}%` },
      );
    }

    const [data, total]: [File[], number] =
      await this.fileRepository.findAndCount({
        where: filters,
        order: { [sortBy]: orderBy },
        take: limit,
        skip,
      });

    return toList([data, total], page, limit);
  }

  async findOne(id: number, lang: string): Promise<File> {
    const file: File = await this.fileRepository.findOne({
      where: { id },
    });

    if (!file) {
      const message: string = await this.i18n.t('file.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return file;
  }

  async remove(id: number, lang: string): Promise<DeleteResult> {
    const file: File = await this.findOne(id, lang);

    if (this.driver === 'firebase') {
      // Best-effort — the DB row is the source of truth.
      await this.firebaseStorage.delete(file.key);
    } else {
      const pathFiles = join(__dirname, `../../../${UPLOAD_FOLDER}`, file.key);
      if (existsSync(pathFiles)) {
        await unlink(pathFiles, (err) => {
          if (err) {
            // console.log('error', err);
          }
        });
      }
    }

    return await this.fileRepository.delete(id);
  }

  // Upload server — legacy local-only serving route, kept for URLs
  // created before Firebase Storage. DEPRECATED: new uploads get
  // absolute Firebase URLs; remove once every row is migrated.
  getUploadFile(path: string, res: Response, lang: string) {
    // basename() collapses any "../" traversal before the path is used.
    const safePath = basename(path);
    const pathFiles = join(__dirname, `../../../${UPLOAD_FOLDER}`, safePath);
    // Send the response but return undefined: returning the Response
    // object makes the global ClassSerializerInterceptor try to
    // serialize it (socket internals included) and crash the request.
    if (existsSync(pathFiles)) {
      res.sendFile(pathFiles);
      return;
    }
    // Previously returned null — which never sent a response and left
    // the request hanging until timeout.
    res.status(404).send();
  }

  async uploadFiles(
    files: FileDto[],
    user: User,
    lang: string,
  ): Promise<File[]> {
    if (!files || files.length === 0) {
      const message: string = await this.i18n.t('file.notFound', {
        lang,
      });

      throw new BadRequestException(message);
    }

    const newFiles: FileDto[] = files.filter((file: FileDto) => file.size > 0);

    const allFiles: File[] = await Promise.all(
      newFiles.map(async (file: FileDto) => {
        const nFile: File = new File();

        nFile.originalname = file.originalname;
        nFile.mimetype = file.mimetype;
        nFile.size = file.size;
        nFile.uploadedById = user?.id ?? null;
        nFile.key = buildFileName(file.originalname);

        if (this.driver === 'firebase') {
          nFile.key = `files/${nFile.key}`;
          nFile.url = await this.uploadBuffer(
            file.buffer,
            nFile.key,
            file.mimetype,
          );
        } else {
          // Legacy local storage: write the in-memory buffer to the
          // upload folder (the interceptor no longer writes to disk).
          writeFileSync(
            join(process.cwd(), `${UPLOAD_FOLDER}`, nFile.key),
            file.buffer,
          );
          const nPath = `${UPLOAD_FOLDER}/${nFile.key}`;
          if (process.env.APP_ENV === 'production') {
            nFile.url = `${APP_URL}/${nPath}`;
          } else {
            nFile.url = `${APP_URL}:${PORT}/${nPath}`;
          }
        }

        return nFile;
      }),
    );

    return await this.fileRepository.save(allFiles);
  }

  /** Uploads a raw buffer (e.g. lock QR codes) and returns its public URL. */
  async uploadBuffer(
    buffer: Buffer,
    objectPath: string,
    contentType: string,
  ): Promise<string> {
    return this.firebaseStorage.uploadBuffer(buffer, objectPath, contentType);
  }
}
