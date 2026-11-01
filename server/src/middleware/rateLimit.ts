import type { Request, RequestHandler } from 'express';
import { AppError } from './errorHandler.js';

// Build a simple in-memory rate limiter: at most `limit` requests per key per window.
// Counts are lost when the server restarts, which is fine for this small app.
export function rateLimit(options: {
  limit: number;
  windowMs: number;
  key: (request: Request) => string;
  message: string;
}): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (request, _response, next) => {
    const now = Date.now();
    const key = options.key(request);
    let entry = hits.get(key);
    // Start a fresh window when there is none or the old one has ended.
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + options.windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > options.limit) {
      throw new AppError(429, options.message);
    }
    next();
  };
}
