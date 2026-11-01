import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit as expressRateLimit } from 'express-rate-limit';
import { AppError } from './errorHandler.js';

// Build a rate limiter: at most `limit` requests per key per window, then a 429 with `message`.
// Counts are kept in memory and are lost when the server restarts, which is fine for this small app.
export function rateLimit(options: {
  limit: number;
  windowMs: number;
  key: (request: Request) => string;
  message: string;
}): RequestHandler {
  return expressRateLimit({
    limit: options.limit,
    windowMs: options.windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (request) => options.key(request),
    // Send the 429 through the central error handler so it has the usual JSON shape.
    handler: () => {
      throw new AppError(429, options.message);
    },
  });
}

// Return the caller's IP address in a safe form for use inside a rate-limit key.
export function clientIp(request: Request) {
  return ipKeyGenerator(request.ip ?? 'unknown');
}
