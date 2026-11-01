import type { RequestHandler } from 'express';
import { Band } from '../models/Band.js';
import { Setlist } from '../models/Setlist.js';
import { AppError } from './errorHandler.js';
import { can, type Action, type Role } from '../permissions.js';

// Require a user to have one of the requested roles in a band.
export function requireBandRole(roles: Role[]): RequestHandler {
  return async (request, response, next) => {
    const bandId = request.params.bandId ?? request.params.id;
    const band = await Band.findById(bandId);
    const member = band?.members.find((item) => item.userId.toString() === request.user?.id);
    if (!member || !roles.includes(member.role as Role)) throw new AppError(403, 'Insufficient band role');
    return next();
  };
}

// Require a user to have a role in the band that owns a setlist.
export function requireSetlistRole(roles: Role[]): RequestHandler {
  return async (request, response, next) => {
    const setlist = await Setlist.findById(request.params.id);
    if (!setlist) throw new AppError(404, 'Setlist not found');
    const band = await Band.findById(setlist.bandId);
    const member = band?.members.find((item) => item.userId.toString() === request.user?.id);
    if (!member || !roles.includes(member.role as Role)) throw new AppError(403, 'Insufficient band role');
    return next();
  };
}

// Enforce an action from the central role matrix for a band route.
export function requireBandPermission(action: Action): RequestHandler {
  return async (request, response, next) => { const bandId = request.params.bandId ?? request.params.id; const band = await Band.findById(bandId); const member = band?.members.find((item) => item.userId.toString() === request.user?.id); if (!member || !can(member.role as Role, action)) throw new AppError(403, "You don't have permission to do that."); return next(); };
}

// Enforce an action from the central role matrix for a setlist route.
export function requireSetlistPermission(action: Action): RequestHandler {
  return async (request, response, next) => { const setlist = await Setlist.findById(request.params.id); const band = setlist && await Band.findById(setlist.bandId); const member = band?.members.find((item) => item.userId.toString() === request.user?.id); if (!member || !can(member.role as Role, action)) throw new AppError(403, "You don't have permission to do that."); return next(); };
}
