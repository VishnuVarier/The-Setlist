import type { ErrorRequestHandler } from 'express';
import { z } from 'zod';
import multer from 'multer';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

// Convert application errors into safe JSON responses.
export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof z.ZodError)
    return response
      .status(400)
      .json({ message: 'Request validation failed', issues: error.issues });
  if (error instanceof multer.MulterError)
    return response
      .status(400)
      .json({
        message:
          error.code === 'LIMIT_FILE_SIZE'
            ? 'Photo must be no larger than 1 MB'
            : 'Invalid photo upload',
      });
  if (error?.name === 'ValidationError')
    return response
      .status(400)
      .json({
        message: 'Database validation failed',
        fields: Object.fromEntries(
          Object.entries(error.errors ?? {}).map(([field, detail]) => [
            field,
            (detail as { message?: string }).message ?? 'Invalid value',
          ]),
        ),
      });
  // Only a plain message is ever sent back, never the error's stack trace (in any NODE_ENV).
  const statusCode = error instanceof AppError ? error.statusCode : 500;
  response
    .status(statusCode)
    .json({ message: statusCode === 500 ? 'Internal server error' : error.message });
};
