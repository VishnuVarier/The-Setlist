import type { RequestHandler } from 'express';
import { z } from 'zod';
import { loginUser, refreshUser, registerUser } from '../services/auth.service.js';

const loginInput = z.object({ email: z.string().email(), password: z.string().min(8) });
const registerInput = loginInput.extend({ name: z.string().min(1), defaultInstrument: z.string().min(1).optional() });

// Register a new user after validating the submitted fields.
export const register: RequestHandler = async (request, response) => { const input = registerInput.parse(request.body); response.status(201).json(await registerUser(input)); };

// Log in a user and return access and refresh tokens.
export const login: RequestHandler = async (request, response) => { const input = loginInput.parse(request.body); response.json(await loginUser(input.email, input.password)); };

// Rotate a refresh token without exposing it in logs.
export const refresh: RequestHandler = async (request, response) => { const input = z.object({ refreshToken: z.string().min(1) }).parse(request.body); response.json(await refreshUser(input.refreshToken)); };
