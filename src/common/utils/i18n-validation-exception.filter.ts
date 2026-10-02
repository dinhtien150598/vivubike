import { ArgumentsHost, Catch } from '@nestjs/common';
import { Response } from 'express';
import {
  I18nContext,
  I18nValidationException,
  I18nValidationExceptionFilter,
} from 'nestjs-i18n';
// formatI18nErrors is not re-exported from the package root in v9.
import { formatI18nErrors } from 'nestjs-i18n/dist/utils/util';
import { ErrorEnvelope } from './api-envelope';

/**
 * Same error translation as nestjs-i18n's I18nValidationExceptionFilter,
 * but emitting the standard { data, meta, error } envelope.
 * Registered after HttpExceptionFilter so it wins for validation errors.
 */
@Catch(I18nValidationException)
export class EnvelopeI18nValidationExceptionFilter extends I18nValidationExceptionFilter {
  catch(exception: I18nValidationException, host: ArgumentsHost) {
    if (host.getType() !== 'http') {
      return super.catch(exception, host);
    }

    const i18n = I18nContext.current(host);
    const errors = formatI18nErrors(exception.errors ?? [], i18n.service, {
      lang: i18n.lang,
    });

    const response = host.switchToHttp().getResponse<Response>();
    const statusCode = exception.getStatus();

    const body: ErrorEnvelope = {
      data: null,
      meta: null,
      error: {
        statusCode,
        message: 'Validation failed',
        errors: this.normalizeValidationErrors(errors) as unknown[],
      },
    };

    response.status(statusCode).json(body);
  }
}
