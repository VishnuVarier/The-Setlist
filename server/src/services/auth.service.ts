import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

// Create access and refresh tokens for a user.
function createTokens(userId: string) {
  const accessToken = jwt.sign({}, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
  const refreshToken = jwt.sign({}, env.JWT_REFRESH_SECRET, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
  return { accessToken, refreshToken };
}

// Verify a user's password and create fresh tokens.
export async function loginUser(email: string, password: string) {
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    throw new AppError(401, 'Invalid email or password');
  // Only say the account is disabled once the password was correct.
  if (user.disabled) {
    throw new AppError(403, 'Account disabled. Contact the administrator.');
  }
  const tokens = createTokens(user.id);
  await User.findByIdAndUpdate(user.id, { $push: { refreshTokens: tokens.refreshToken } });
  return {
    user: { id: user.id, name: user.name, email: user.email },
    mustChangePassword: user.mustChangePassword,
    ...tokens,
  };
}

// Change the logged-in user's display name.
export async function updateUserName(userId: string, name: string) {
  const user = await User.findByIdAndUpdate(
    userId,
    { name },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) throw new AppError(401, 'Authentication required');
  return { id: user.id, name: user.name, email: user.email };
}

// Change the password after checking the current one; signs out other devices and returns fresh tokens.
export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(401, 'Authentication required');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError(400, 'Current password is incorrect');
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const tokens = createTokens(user.id);
  // Replacing the refresh token list signs out every other device.
  await User.findByIdAndUpdate(user.id, {
    passwordHash,
    mustChangePassword: false,
    refreshTokens: [tokens.refreshToken],
  });
  return { ...tokens, mustChangePassword: false };
}

// Rotate a valid refresh token into a new access and refresh token pair.
export async function refreshUser(refreshToken: string) {
  const payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET, {
    algorithms: ['HS256'],
  }) as { sub: string };
  const user = await User.findOne({ _id: payload.sub, refreshTokens: refreshToken });
  if (!user) throw new AppError(401, 'Invalid refresh token');
  // A disabled account loses every refresh token.
  if (user.disabled) {
    await User.findByIdAndUpdate(user.id, { refreshTokens: [] });
    throw new AppError(401, 'Invalid refresh token');
  }
  const tokens = createTokens(user.id);
  await User.findByIdAndUpdate(user.id, {
    $pull: { refreshTokens: refreshToken },
    $push: { refreshTokens: tokens.refreshToken },
  });
  return { ...tokens, mustChangePassword: user.mustChangePassword };
}

// Return the logged-in user's details and whether they must change their password.
export async function getCurrentUser(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(401, 'Authentication required');
  return {
    user: { id: user.id, name: user.name, email: user.email },
    mustChangePassword: user.mustChangePassword,
  };
}

// Sign out this device by forgetting its refresh token.
export async function logoutUser(userId: string, refreshToken: string) {
  await User.findByIdAndUpdate(userId, { $pull: { refreshTokens: refreshToken } });
}
