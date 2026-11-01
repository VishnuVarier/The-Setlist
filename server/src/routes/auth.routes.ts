import { Router } from 'express';
import { changePassword, login, logout, me, refresh } from '../controllers/auth.controller.js';
import { requireAuthAllowPasswordChange } from '../middleware/auth.js';
import { clientIp, rateLimit } from '../middleware/rateLimit.js';

export const authRoutes = Router();
authRoutes.post(
  '/login',
  // At most 10 login attempts per IP address and email every 15 minutes.
  rateLimit({
    limit: 10,
    windowMs: 15 * 60 * 1000,
    key: (request) => {
      const email = String(request.body?.email ?? '')
        .trim()
        .toLowerCase();
      return `login:${clientIp(request)}:${email}`;
    },
    message: 'Too many login attempts. Please try again in 15 minutes.',
  }),
  login,
);
authRoutes.post(
  '/refresh',
  // At most 60 token refreshes per IP address every 15 minutes.
  rateLimit({
    limit: 60,
    windowMs: 15 * 60 * 1000,
    key: (request) => `refresh:${clientIp(request)}`,
    message: 'Too many requests. Please try again in 15 minutes.',
  }),
  refresh,
);
// These three still work while the user must change their password.
authRoutes.get('/me', requireAuthAllowPasswordChange, me);
authRoutes.post('/logout', requireAuthAllowPasswordChange, logout);
authRoutes.post(
  '/change-password',
  requireAuthAllowPasswordChange,
  // At most 10 password attempts per user per hour (slows down guessing).
  rateLimit({
    limit: 10,
    windowMs: 60 * 60 * 1000,
    key: (request) => `password:${request.user!.id}`,
    message: 'Too many attempts. Please try again in an hour.',
  }),
  changePassword,
);
