import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

// Create access and refresh tokens for a user.
function createTokens(userId: string) {
  const accessToken = jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
  const refreshToken = jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: userId,
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
  return { accessToken, refreshToken };
}

// Register a user with a securely hashed password.
export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  defaultInstrument?: string;
}) {
  if (await User.exists({ email: input.email }))
    throw new AppError(409, 'Email is already registered');
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: input.email,
    defaultInstrument: input.defaultInstrument,
    passwordHash,
  });
  const tokens = createTokens(user.id);
  await User.findByIdAndUpdate(user.id, { $push: { refreshTokens: tokens.refreshToken } });
  return { user: { id: user.id, name: user.name, email: user.email }, ...tokens };
}

// Verify a user's password and create fresh tokens.
export async function loginUser(email: string, password: string) {
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    throw new AppError(401, 'Invalid email or password');
  const tokens = createTokens(user.id);
  await User.findByIdAndUpdate(user.id, { $push: { refreshTokens: tokens.refreshToken } });
  return { user: { id: user.id, name: user.name, email: user.email }, ...tokens };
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
  await User.findByIdAndUpdate(user.id, { passwordHash, refreshTokens: [tokens.refreshToken] });
  return tokens;
}

// Rotate a valid refresh token into a new access and refresh token pair.
export async function refreshUser(refreshToken: string) {
  const payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { sub: string };
  const user = await User.findOne({ _id: payload.sub, refreshTokens: refreshToken });
  if (!user) throw new AppError(401, 'Invalid refresh token');
  const tokens = createTokens(user.id);
  await User.findByIdAndUpdate(user.id, {
    $pull: { refreshTokens: refreshToken },
    $push: { refreshTokens: tokens.refreshToken },
  });
  return tokens;
}
