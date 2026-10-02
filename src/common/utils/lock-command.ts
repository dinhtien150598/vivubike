import { HttpService } from '@nestjs/axios';
import { HttpStatus } from '@nestjs/common';
import * as dayjs from 'dayjs';

const LOCK_NEW_MODEL_URL = process.env.LOCK_NEW_MODEL_URL;
const LOCK_OLD_MODEL_URL = process.env.LOCK_OLD_MODEL_URL;

export interface ILockCommand {
  success: boolean;
  status?: string;
  item?: any;
  data?: any;
  error?: any;
}

export const getLockCommand = async (payload: {
  command: string;
  IMEI: string;
  httpService: HttpService;
  method?: 'get' | 'post' | 'put';
  isNewModel?: boolean;
}): Promise<ILockCommand> => {
  const {
    IMEI,
    command,
    httpService,
    method = 'get',
    isNewModel = false,
  } = payload;
  const lockUrl = isNewModel ? LOCK_NEW_MODEL_URL : LOCK_OLD_MODEL_URL;
  const url = `${lockUrl}/device/${IMEI}${command}`;

  if (method === 'get') {
    const lockResp: ILockCommand = await httpService.axiosRef
      .get(url)
      .then((res) => {
        const { data, status } = res;
        if (status === HttpStatus.OK && data?.success) {
          return data;
        }

        return {
          success: false,
          item: null,
          error: `Lock IMEI (${IMEI}): Not available`,
        };
      })
      .catch(async (error) => {
        return {
          success: false,
          item: null,
          error: error?.message,
        };
      });

    if (!lockResp.success) {
      return {
        success: false,
        item: null,
        error: lockResp.error,
      };
    }

    return lockResp;
  }

  if (method === 'post') {
    const lockResp: ILockCommand = await httpService.axiosRef
      .post(url, {})
      .then((res) => {
        const { data, status } = res;
        if (status === HttpStatus.OK && data?.success) {
          return data;
        }

        return {
          success: false,
          item: null,
          error: `Lock IMEI (${IMEI}): Not available`,
        };
      })
      .catch(async (error) => {
        return {
          success: false,
          item: null,
          error: error?.message,
        };
      });

    if (!lockResp.success) {
      return {
        success: false,
        item: null,
        error: lockResp.error,
      };
    }

    return lockResp;
  }
};
