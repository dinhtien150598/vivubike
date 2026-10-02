import { getRepository } from '@common/utils/legacy-repository';
import { DeviceService } from '@modules/device/device.service';
import { NotificationService } from '@modules/notification/notification.service';
import User from '@modules/user/entities/user.entity';
import { UserService } from '@modules/user/user.service';
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import * as dayjs from 'dayjs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { DecodedIdToken } from 'firebase-admin/auth';
import { trim } from 'lodash';
import { I18nService } from 'nestjs-i18n';
import { EntityManager } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { TokenService } from '@common/auth/token.service';
import { OtpType } from '@common/constants/otp.constant';
import { StringeeService } from '@shared/stringee/stringee.service';
import { generateRandomNumber, prefixZeroPhoneVN } from '@common/utils/common';
import { checkPhoneNumber } from '@common/utils/regex';
import Countries from '../countries/entities/countries.entity';
import Organization from '../organization/entities/organization.entity';
import { SystemConfig } from '../system-config/entities/system-config.entity';
import OtpSession from '../user/entities/otp-session.entity';
import { Status } from '../user/user.constant';
import { LoginDto, LoginResponse, LogoutDto } from './dto/auth.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterV1Dto } from './dto/register-v1.dto';
import { CheckPhoneDto, RegisterDto } from './dto/register.dto';
import { ResendOtpRegisterDto } from './dto/resend-otp-register.dto';
import { ResetPasswordV1Dto } from './dto/reset-password-v1.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { SendOtpForgotPasswordDto } from './dto/send-otp-forgot-password.dto';
import { SendOtpRegisterDto } from './dto/send-otp-register.dto';
import { VerifyOtpForgotPasswordDto } from './dto/verify-otp-forgot-password.dto';
import { VerifyOtpRegisterDto } from './dto/verify-otp-register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly tokenService: TokenService,
    private readonly i18n: I18nService,
    private readonly notificationService: NotificationService,
    private readonly deviceService: DeviceService,
    @InjectEntityManager() private readonly entityManager: EntityManager,
    private readonly stringeeService: StringeeService,
  ) {}

  async generateToken(user: User): Promise<LoginResponse> {
    return this.tokenService.signPair(user.id, 'user');
  }

  async register(
    registerDto: RegisterDto,
    lang: string,
  ): Promise<LoginResponse> {
    const { idToken, fcmToken, deviceInfo } = registerDto;

    try {
      try {
        await getAuth().verifyIdToken(idToken, true);
      } catch (error) {
        const message: string = await this.i18n.t('auth.idToken.invalid', {
          lang,
        });

        throw new UnauthorizedException(message);
      }

      const user: User = await this.userService.createBySignUp(
        registerDto,
        lang,
      );

      await this.deviceService.registerNotification(fcmToken, user, deviceInfo);

      return await this.generateToken(user);
    } catch (error) {
      throw error;
    }
  }

  /**
   * @WHAT : check sdt da dang ky tren he thong chua
   */
  async checkPhoneNumber(
    { phone }: CheckPhoneDto,
    lang: string,
  ): Promise<boolean> {
    const nPhone: string = phone.replace('+', '');
    const user: User = await getRepository(User).findOne({
      where: {
        phone: nPhone,
      },
      withDeleted: true,
    });
    if (user?.status === Status.INACTIVE) {
      const message: string = await this.i18n.t('auth.accountInactive', {
        lang,
      });
      throw new UnauthorizedException(message);
    }

    if (user) {
      const message: string = await this.i18n.t('user.phone.existed', {
        lang,
      });
      throw new UnauthorizedException(message);
    }

    return true;
  }

  async checkPhoneForgotPassword({ phone }: CheckPhoneDto, lang: string) {
    const nPhone: string = phone.replace('+', '');
    const user: User = await getRepository(User).findOne({
      where: {
        phone: nPhone,
      },
      withDeleted: true,
    });
    if (!user) {
      const message: string = await this.i18n.t('auth.phone.notRegistered', {
        lang,
      });

      throw new BadRequestException(message);
    }

    if (user.status !== Status.ACTIVE) {
      const message: string = await this.i18n.t('auth.account.inActive', {
        lang,
      });

      throw new BadRequestException(message);
    }

    return true;
  }

  async login(
    { password, fcmToken, usernameOrPhone, deviceInfo }: LoginDto,
    lang: string,
  ): Promise<LoginResponse> {
    const phone: string = usernameOrPhone.replace('+', '');
    const validPhone = checkPhoneNumber(phone);
    let user: User;

    if (validPhone) {
      user = await getRepository(User).findOne({
        where: { phone },
        withDeleted: true,
      });
    } else {
      user = await getRepository(User).findOne({
        where: { username: usernameOrPhone },
        withDeleted: true,
      });
    }

    if (!user) {
      const message: string = await this.i18n.t('auth.wrongCredentials', {
        lang,
      });
      throw new UnauthorizedException(message);
    }

    if (user && user.status === Status.INACTIVE) {
      const message: string = await this.i18n.t('auth.account.inActive', {
        lang,
      });

      throw new UnauthorizedException(message);
    }

    const isValidPassword: boolean = await this.userService.comparePassword(
      user.id,
      password,
    );

    if (!isValidPassword) {
      const message: string = await this.i18n.t('auth.password.wrong', {
        lang,
      });

      throw new UnauthorizedException(message);
    }

    await this.userService.updateTimeLogin(user.id);
    if (fcmToken) {
      await this.deviceService.registerNotification(fcmToken, user, deviceInfo);
    }
    return await this.generateToken(user);
  }

  async refresh(
    { refreshToken }: RefreshTokenDto,
    lang: string,
  ): Promise<LoginResponse> {
    try {
      const payload = this.tokenService.verifyRefreshToken(
        refreshToken,
        'user',
      );
      const user = await this.userService.findById(payload.id);
      if (!user || !!user.deletedAt) throw new UnauthorizedException();

      return this.tokenService.signPair(user.id, 'user');
    } catch (error) {
      const message: string = await this.i18n.t('auth.refreshToken.invalid', {
        lang,
      });

      throw new UnauthorizedException(message);
    }
  }

  async resetPassword(
    { idToken, phone, password }: ResetPasswordDto,
    lang: string,
  ): Promise<boolean> {
    try {
      let decode: DecodedIdToken;

      try {
        decode = await getAuth().verifyIdToken(idToken, true);
      } catch (error) {
        const message: string = await this.i18n.t('auth.idToken.invalid', {
          lang,
        });

        throw new UnauthorizedException(message);
      }
      const nPhone: string = phone.replace('+', '');

      if (nPhone !== decode.phone_number.replace('+', '')) {
        const message: string = await this.i18n.t('auth.idToken.invalid', {
          lang,
        });

        throw new UnauthorizedException(message);
      }

      const expireTime: number = decode.exp * 1000;

      const currentTime: number = Date.now();

      if (currentTime > expireTime) {
        const message: string = await this.i18n.t('auth.idToken.expired', {
          lang,
        });

        throw new UnauthorizedException(message);
      }

      const user: User = await this.userService.findByPhone(nPhone, lang);

      return await this.userService.resetPassword(user.id, password);
    } catch (error) {
      throw error;
    }
  }

  async logout({ fcmToken }: LogoutDto, user: User) {
    if (fcmToken) {
      await this.deviceService.remove(fcmToken, user);
    }

    return true;
  }

  // otp
  async sendOtpRegister(payload: SendOtpRegisterDto, lang: string) {
    try {
      const nPhone: string = payload.phone.replace('+', '');
      let user = await getRepository(User).findOne({
        where: { phone: nPhone },
      });
      if (user && user.isVerifyPhone) {
        const message: string = await this.i18n.t('user.phone.existed', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (!user) {
        const nUser = new User();
        nUser.phone = nPhone;
        nUser.username = nPhone;

        user = await getRepository(User).save(nUser);
      }

      // send otp to phone
      await this.sendPhoneOtp(user, OtpType.register, lang);

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [sendOtpRegister]', error);
      throw error;
    }
  }

  async resendOtpRegister(payload: ResendOtpRegisterDto, lang: string) {
    try {
      const nPhone: string = payload.phone.replace('+', '');
      const user = await getRepository(User).findOne({
        where: { phone: nPhone },
      });
      if (!user) {
        const message: string = await this.i18n.t('user.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (user && user.isVerifyPhone) {
        const message: string = await this.i18n.t('user.phone.existed', {
          lang,
        });
        throw new BadRequestException(message);
      }

      // send otp to phone
      await this.sendPhoneOtp(user, OtpType.register, lang);

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [resendOtpRegister]', error);
      throw error;
    }
  }

  async sendPhoneOtp(user: User, type: number, lang: string) {
    let phoneOtp = await getRepository(OtpSession).findOne({
      where: {
        userId: user.id,
        type,
        isVerified: false,
      },
    });

    const systemConfig = await getRepository(SystemConfig).findOne({
      where: {},
    });
    if (
      phoneOtp &&
      dayjs().diff(dayjs(phoneOtp?.timeSent).toDate(), 'second') <=
        systemConfig.second_resend_otp_phone
    ) {
      const diffTime = dayjs().diff(
        dayjs(phoneOtp?.timeSent).toDate(),
        'second',
      );
      const timeRemaing = systemConfig.second_resend_otp_phone - diffTime;
      const message: string = await this.i18n.t(
        'otpSession.resendAfterSeconds',
        {
          lang,
          args: {
            resendSeconds: timeRemaing,
          },
        },
      );
      throw new BadRequestException(message);
    }

    const inBlockTime =
      phoneOtp &&
      dayjs().diff(dayjs(phoneOtp?.updatedAt), 'minute') <=
        systemConfig.minute_block_resend_otp_phone &&
      phoneOtp?.wrongCount >= systemConfig.count_wrong_otp;

    if (inBlockTime) {
      const message: string = await this.i18n.t('otpSession.enterWrongOtp', {
        lang,
      });
      throw new BadRequestException(message);
    }

    const otpCode = generateRandomNumber(6); // generate rand number, length: 6
    const expiredTime = dayjs().add(30, 'minute').toDate();

    if (phoneOtp) {
      phoneOtp.code = otpCode;
      phoneOtp.expiredTime = expiredTime;
      phoneOtp.type = type;
      phoneOtp.timeSent = dayjs().toDate();
      phoneOtp = await getRepository(OtpSession).save(phoneOtp);
    } else {
      const nPhoneOtp = new OtpSession();
      nPhoneOtp.code = otpCode;
      nPhoneOtp.wrongCount = 0;
      nPhoneOtp.expiredTime = expiredTime;
      nPhoneOtp.type = type;
      nPhoneOtp.timeSent = dayjs().toDate();
      nPhoneOtp.userId = user.id;
      phoneOtp = await getRepository(OtpSession).save(nPhoneOtp);
    }

    try {
      let content =
        'Cam on quy khach da su dung dich vu cua chung toi. Chuc quy khach mot ngay tot lanh!';
      switch (type) {
        case OtpType.register:
          content = `Ma xac thuc dang ky tai khoan cua ban la: ${otpCode}. Ma xac thuc co hieu luc trong 30 phut, vui long khong chia se cho bat ky ai.`;
          break;
        case OtpType.resetPassword:
          content = `Ma xac thuc doi mat khau cua ban la: ${otpCode}. Ma xac thuc co hieu luc trong 30 phut, vui long khong chia se cho bat ky ai.`;
          break;
      }

      await this.stringeeService.sendOtpToPhone({ phone: user.phone, content });
    } catch (error) {
      console.log(`🛑️ ~ Errors [sendPhoneOtp] type: ${type}`, error);
    }
  }

  async verifyOtpRegister(payload: VerifyOtpRegisterDto, lang: string) {
    try {
      const { code, phone } = payload;
      const nPhone: string = phone.replace('+', '');
      const user = await getRepository(User).findOne({
        where: { phone: nPhone },
      });
      if (!user) {
        const message: string = await this.i18n.t('user.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (user && user.isVerifyPhone) {
        const message: string = await this.i18n.t('user.phone.existed', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const otpCode = await getRepository(OtpSession).findOne({
        where: { type: OtpType.register, userId: user.id },
      });
      if (!otpCode) {
        const message: string = await this.i18n.t('otpSession.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      // Enforce the wrong-attempt limit HERE (it was only checked at
      // send time, leaving the verify endpoint open to brute force).
      const systemConfig = await getRepository(SystemConfig).findOne({
        where: {},
      });
      if (otpCode.wrongCount >= (systemConfig?.count_wrong_otp ?? 5)) {
        const message: string = await this.i18n.t('otpSession.enterWrongOtp', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const isExpiredCode =
        dayjs().diff(dayjs(otpCode?.expiredTime).toDate(), 'second') > 0;
      if (isExpiredCode) {
        const message: string = await this.i18n.t('otpSession.expired', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (otpCode.code !== code) {
        otpCode.wrongCount += 1;
        await getRepository(OtpSession).save(otpCode);

        const message: string = await this.i18n.t('otpSession.wrongCode', {
          lang,
        });
        throw new BadRequestException(message);
      }

      otpCode.isVerified = true;
      await getRepository(OtpSession).save(otpCode);

      const token = `${otpCode.id}${otpCode.code}${dayjs(
        otpCode.timeSent,
      ).unix()}`;

      return {
        code,
        token,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [verifyOtpRegister]', error);

      throw error;
    }
  }

  async registerV1(payload: RegisterV1Dto, lang: string) {
    try {
      const {
        phone,
        password,
        fullName,
        fcmToken,
        deviceInfo,
        dateOfBirth,
        countryId,
        gender,
        organizationId,
        code,
        token,
      } = payload;

      const nPhone = phone.replace('+', '');

      let user = await getRepository(User).findOne({
        where: { phone: nPhone },
      });
      if (!user) {
        const message: string = await this.i18n.t('user.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (user && user.isVerifyPhone) {
        const message: string = await this.i18n.t('user.phone.existed', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const otpCode = await getRepository(OtpSession).findOne({
        where: {
          code,
          isVerified: true,
          userId: user.id,
          type: OtpType.register,
        },
      });
      if (!otpCode) {
        const message: string = await this.i18n.t('otpSession.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const validToken =
        token ===
        `${otpCode.id}${otpCode.code}${dayjs(otpCode.timeSent).unix()}`;
      if (!validToken) {
        const message: string = await this.i18n.t('otpSession.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (organizationId) {
        const organization = await getRepository(Organization).findOne({
          where: { id: organizationId },
        });
        if (!organization) {
          const message: string = await this.i18n.t('organization.notFound', {
            lang,
          });
          throw new BadRequestException(message);
        }

        user.organizations = [organization];
      }

      if (countryId) {
        const country = await getRepository(Countries).findOne({
          where: { id: countryId },
        });
        if (!country) {
          const message: string = await this.i18n.t('country.notFound', {
            lang,
          });
          throw new BadRequestException(message);
        }

        user.country = country;
      } else {
        const country = await getRepository(Countries).findOne({
          where: { code: 'VN' },
        });
        user.country = country;
      }

      await this.entityManager.transaction(async (manager: EntityManager) => {
        const hashPassword: string = this.userService.hashPassword(password);
        user.password = hashPassword;
        user.fullName = trim(fullName);
        user.dateOfBirth = dateOfBirth;
        user.gender = gender;
        user.isVerifyPhone = true;
        user.referralCode = uuid().substr(30, 36);

        user = await manager.getRepository(User).save(user);

        await manager.getRepository(OtpSession).delete(otpCode.id);
      });

      await this.deviceService.registerNotification(fcmToken, user, deviceInfo);

      return user;
    } catch (error) {
      console.log('🛑️ ~ Errors [registerV1]', error);
      throw error;
    }
  }

  async sendOtpForgotPassword(payload: SendOtpForgotPasswordDto, lang: string) {
    try {
      const nPhone: string = payload.phone.replace('+', '');
      const user = await getRepository(User).findOne({
        where: { phone: nPhone, isVerifyPhone: true },
      });
      if (!user) {
        const message: string = await this.i18n.t('user.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      // send otp to phone
      await this.sendPhoneOtp(user, OtpType.resetPassword, lang);

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [sendOtpForgotPassword]', error);
      throw error;
    }
  }

  async resendOtpForgotPassword(
    payload: SendOtpForgotPasswordDto,
    lang: string,
  ) {
    try {
      const nPhone: string = payload.phone.replace('+', '');
      const user = await getRepository(User).findOne({
        where: { phone: nPhone, isVerifyPhone: true },
      });
      if (!user) {
        const message: string = await this.i18n.t('user.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      // send otp to phone
      await this.sendPhoneOtp(user, OtpType.resetPassword, lang);

      return true;
    } catch (error) {
      console.log('🛑️ ~ Errors [resendOtpForgotPassword]', error);
      throw error;
    }
  }

  async verifyOtpForgotPassword(
    payload: VerifyOtpForgotPasswordDto,
    lang: string,
  ) {
    try {
      const { code, phone } = payload;
      const nPhone: string = phone.replace('+', '');
      const user = await getRepository(User).findOne({
        where: { phone: nPhone, isVerifyPhone: true },
      });
      if (!user) {
        const message: string = await this.i18n.t('user.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const otpCode = await getRepository(OtpSession).findOne({
        where: { type: OtpType.resetPassword, userId: user.id },
      });
      if (!otpCode) {
        const message: string = await this.i18n.t('otpSession.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      // Enforce the wrong-attempt limit HERE (it was only checked at
      // send time, leaving the verify endpoint open to brute force).
      const systemConfig = await getRepository(SystemConfig).findOne({
        where: {},
      });
      if (otpCode.wrongCount >= (systemConfig?.count_wrong_otp ?? 5)) {
        const message: string = await this.i18n.t('otpSession.enterWrongOtp', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const isExpiredCode =
        dayjs().diff(dayjs(otpCode?.expiredTime).toDate(), 'second') > 0;
      if (isExpiredCode) {
        const message: string = await this.i18n.t('otpSession.expired', {
          lang,
        });
        throw new BadRequestException(message);
      }

      if (otpCode.code !== code) {
        otpCode.wrongCount += 1;
        await getRepository(OtpSession).save(otpCode);

        const message: string = await this.i18n.t('otpSession.wrongCode', {
          lang,
        });
        throw new BadRequestException(message);
      }

      otpCode.isVerified = true;
      await getRepository(OtpSession).save(otpCode);

      const token = `${otpCode.id}${otpCode.code}${dayjs(
        otpCode.timeSent,
      ).unix()}`;

      return {
        code,
        token,
      };
    } catch (error) {
      console.log('🛑️ ~ Errors [verifyOtpRegister]', error);

      throw error;
    }
  }

  async resetPasswordV1(payload: ResetPasswordV1Dto, lang: string) {
    try {
      const { code, token, password, phone } = payload;
      const nPhone = phone.replace('+', '');
      let user = await getRepository(User).findOne({
        where: { phone: nPhone },
      });
      if (!user || !user?.isVerifyPhone) {
        const message: string = await this.i18n.t('user.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const otpCode = await getRepository(OtpSession).findOne({
        where: {
          code,
          isVerified: true,
          userId: user.id,
          type: OtpType.resetPassword,
        },
      });
      if (!otpCode) {
        const message: string = await this.i18n.t('otpSession.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const validToken =
        token ===
        `${otpCode.id}${otpCode.code}${dayjs(otpCode.timeSent).unix()}`;
      if (!validToken) {
        const message: string = await this.i18n.t('otpSession.notFound', {
          lang,
        });
        throw new BadRequestException(message);
      }

      const hashPassword = this.userService.hashPassword(password);
      user.password = hashPassword;
      user = await getRepository(User).save(user);

      // One-time use: a captured/brute-forced OTP must not reset the
      // password again (registerV1 already deletes its session).
      await getRepository(OtpSession).delete({ id: otpCode.id });

      return user;
    } catch (error) {
      console.log('🛑️ ~ Errors [resetPasswordV1]', error);
      throw error;
    }
  }
}
