import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SecondExpiredOtpSms } from '@common/constants/otp.constant';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class StringeeService {
  private stringeeIdKey: string;
  private stringeeSecretKey: string;
  private stringeeApiUrl: string;
  private stringeeBrandname: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.stringeeIdKey = configService.get('stringee_id_key');
    this.stringeeSecretKey = configService.get('stringee_secret_key');
    this.stringeeApiUrl = configService.get('stringee_api_url');
    this.stringeeBrandname = configService.get('stringee_brandname');
  }

  genAccessToken(): string {
    const now = Math.floor(Date.now() / 1000);
    const expTime = now + SecondExpiredOtpSms;

    const header = { cty: 'stringee-api;v=1', typ: 'JWT', alg: 'HS256' };
    const payload = {
      jti: this.stringeeIdKey + '-' + now,
      iss: this.stringeeIdKey,
      exp: expTime,
      rest_api: true,
    };

    const token = jwt.sign(payload, this.stringeeSecretKey, {
      algorithm: 'HS256',
      header: header,
    });

    return token;
  }

  async sendOtpToPhone(payload: { phone: string; content: string }) {
    const { phone, content } = payload;
    const payloadSms = [
      {
        from: this.stringeeBrandname,
        to: phone,
        text: content,
      },
    ];

    try {
      const resp = await this.httpService.axiosRef.post(
        this.stringeeApiUrl,
        JSON.stringify({
          sms: payloadSms,
        }),
        {
          headers: {
            'X-STRINGEE-AUTH': this.genAccessToken(),
          },
        },
      );
      const data = await resp.data;
      // Structural log only — never log the OTP body or the phone number.
      console.log('[stringee] OTP sms requested');
    } catch (error) {
      console.log('🛑️ ~ Errors sendOtpToPhone:::', error);
    }
  }
}
