import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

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

// Verify the access token, check the account still exists, and attach its user id to the request.
export async function requireAuth(request: Request, response: Response, next: NextFunction) {
  const token = request.headers.authorization?.replace('Bearer ', '');
  if (!token) return response.status(401).json({ message: 'Authentication required' });
  let userId: string;
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub: string };
    userId = payload.sub;
  } catch {
    return response.status(401).json({ message: 'Invalid access token' });
  }
  // A deleted account's tokens must stop working straight away.
  const exists = await User.exists({ _id: userId });
  if (!exists) {
    return response.status(401).json({ message: 'Invalid access token' });
  }
  request.user = { id: userId };
  return next();
}
