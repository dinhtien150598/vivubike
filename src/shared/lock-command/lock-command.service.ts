import { HttpService } from '@nestjs/axios';
import { HttpStatus, Injectable } from '@nestjs/common';

const LOCK_NEW_MODEL_URL = process.env.LOCK_NEW_MODEL_URL;

export interface LockCommandResult {
  success: boolean;
  error?: string;
}

@Injectable()
export class LockCommandService {
  constructor(private readonly httpService: HttpService) {}

  /**
   * Fires one HTTP command at the lock server (new-model locks).
   *
   * Port of the former lock-command util with `isNewModel: true`:
   * URL is `${LOCK_NEW_MODEL_URL}/device/${IMEI}${command}`, `method`
   * get (querystring) or post (empty JSON body), success = HTTP 200 and
   * `response.data.success` truthy. Never throws — transport failures
   * resolve to `{ success: false }` so callers keep their fail-soft flow.
   */
  async send({
    command,
    IMEI,
    method = 'get',
  }: {
    command: string;
    IMEI: string;
    method?: 'get' | 'post';
  }): Promise<LockCommandResult> {
    const url = `${LOCK_NEW_MODEL_URL}/device/${IMEI}${command}`;

    try {
      const res =
        method === 'post'
          ? await this.httpService.axiosRef.post(url, {})
          : await this.httpService.axiosRef.get(url);
      const { data, status } = res;

      if (status === HttpStatus.OK && data?.success) {
        return { success: true };
      }

      return {
        success: false,
        error: `Lock IMEI (${IMEI}): Not available`,
      };
    } catch (error) {
      return {
        success: false,
        error: error?.message,
      };
    }
  }

  unlock(imei: string) {
    return this.send({ command: '/unlock', IMEI: imei, method: 'post' });
  }

  status(imei: string) {
    // every historical call site issued /status as a POST
    return this.send({ command: '/status', IMEI: imei, method: 'post' });
  }

  beaconSearchAgain(imei: string) {
    return this.send({ command: '/beacon/search-again', IMEI: imei });
  }

  positionInterval(imei: string, seconds: number) {
    return this.send({
      command: `/position-interval/${seconds}`,
      IMEI: imei,
      method: 'post',
    });
  }
}
