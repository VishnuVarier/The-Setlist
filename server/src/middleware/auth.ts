import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { disconnectUserSockets } from '../sockets/index.js';

declare global {
  namespace Express {
    interface User {
      id: string;
    }
    interface Request {
      user?: User;
    }
  }
}

// Check the access token and load the user; blocks users who must change their password
// unless allowPasswordChange is true.
async function checkAuth(
  request: Request,
  response: Response,
  next: NextFunction,
  allowPasswordChange: boolean,
) {
  const token = request.headers.authorization?.replace('Bearer ', '');
  if (!token) return response.status(401).json({ message: 'Authentication required' });
  let userId: string;
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    }) as { sub: string };
    userId = payload.sub;
  } catch {
    return response.status(401).json({ message: 'Invalid access token' });
  }
  // Deleted or disabled accounts must lose access straight away.
  const user = await User.findById(userId).select('disabled mustChangePassword');
  if (!user || user.disabled) {
    // Also close any live-update sockets that were opened before the account was disabled.
    disconnectUserSockets(userId);
    return response.status(401).json({ message: 'Invalid access token' });
  }
  if (user.mustChangePassword && !allowPasswordChange) {
    return response
      .status(403)
      .json({ message: 'Please change your password first.', code: 'PASSWORD_CHANGE_REQUIRED' });
  }
  request.user = { id: userId };
  return next();
}

// Require a signed-in, enabled user who has no pending password change.
export async function requireAuth(request: Request, response: Response, next: NextFunction) {
  return checkAuth(request, response, next, false);
}

// Like requireAuth, but also lets through users who must change their password.
export async function requireAuthAllowPasswordChange(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  return checkAuth(request, response, next, true);
}
