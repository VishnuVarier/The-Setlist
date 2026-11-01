import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  acceptInvite,
  cancelInvite,
  createInvite,
  declineInvite,
  listBandInvites,
  listMyInvites,
} from '../services/invite.service.js';

// Invite an email address to the band (admins only, checked by the route).
export const postBandInvite: RequestHandler = async (request, response) => {
  const input = z
    .object({
      email: z.string().trim().toLowerCase().pipe(z.email()),
      role: z.enum(['admin', 'member', 'viewer']).default('member'),
    })
    .parse(request.body);
  await createInvite(String(request.params.bandId), request.user!.id, input.email, input.role);
  // Same reply whether or not an account exists for the email.
  response.status(201).json({ message: 'Invitation sent' });
};

// List the band's pending invitations (admins only).
export const getBandInvites: RequestHandler = async (request, response) => {
  response.json(await listBandInvites(String(request.params.bandId)));
};

// Cancel one of the band's pending invitations (admins only).
export const removeBandInvite: RequestHandler = async (request, response) => {
  await cancelInvite(String(request.params.bandId), String(request.params.inviteId));
  response.status(204).end();
};

// List invitations sent to the logged-in user's email.
export const getMyInvites: RequestHandler = async (request, response) => {
  response.json(await listMyInvites(request.user!.id));
};

// Accept one of the logged-in user's invitations and return the band.
export const postAcceptInvite: RequestHandler = async (request, response) => {
  response.json(await acceptInvite(request.user!.id, String(request.params.id)));
};

// Decline one of the logged-in user's invitations.
export const postDeclineInvite: RequestHandler = async (request, response) => {
  await declineInvite(request.user!.id, String(request.params.id));
  response.status(204).end();
};
