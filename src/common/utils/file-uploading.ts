import { BadRequestException } from '@nestjs/common';
import { toLower } from 'lodash';
import { extname } from 'path';
import { v4 as uuid } from 'uuid';

export const imageFileFilter = (req, file, callback) => {
  if (!toLower(file.originalname).match(/\.(jpg|jpeg|png|gif|heic)$/)) {
    return callback(
      new BadRequestException('Only image files are allowed!'),
      false,
    );
  }

  callback(null, true);
};

/**
 * Builds the stored object name for an upload:
 * `<uuid>-<original basename><extension>`. Shared by the multer
 * filename callback and the storage drivers.
 */
export const buildFileName = (originalname: string): string => {
  const name = originalname.split('.')[0];
  const fileExtName = extname(originalname);
  const pName: string = uuid();

  return `${pName}-${name}${fileExtName}`;
};

export const editFileName = (req, file, callback) => {
  callback(null, buildFileName(file.originalname));
};
