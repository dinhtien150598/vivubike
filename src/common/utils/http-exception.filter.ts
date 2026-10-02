import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorEnvelope } from './api-envelope';

/**
 * Wraps every HTTP error in the standard envelope:
 * { data: null, meta: null, error: { statusCode, message, errors } }.
 * See docs/API_CONTRACT.md. Non-HTTP hosts (RMQ) keep raw exception
 * behavior — the envelope is an HTTP-only contract.
 */
@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    if (host.getType() !== 'http') {
      throw exception;
    }

    const response = host.switchToHttp().getResponse<Response>();
    const status = exception.getStatus();

    const { statusCode, message, error }: any = exception.getResponse();

    const body: ErrorEnvelope = {
      data: null,
      meta: null,
      error: {
        statusCode: statusCode ?? status,
        message: error ?? exception.message,
        errors: [message],
      },
    };

    response.status(status).json(body);
  }
}
