import { Band } from '../models/Band.js';
import { Invite, INVITE_LIFETIME_MS } from '../models/Invite.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';

type Role = 'admin' | 'member' | 'viewer';

// Every accept/decline failure uses this one message so nothing is revealed about why it failed.
const INVITE_NOT_FOUND = 'Invitation not found or no longer valid';

// Return the inviter's name, or "Former member" when their account was deleted.
function inviterName(invitedBy: unknown) {
  const user = invitedBy as { name?: string } | null;
  return user?.name || 'Former member';
}

// Create (or refresh) a pending invitation. The reply never says whether an account exists.
export async function createInvite(bandId: string, inviterId: string, email: string, role: Role) {
  const band = await Band.findById(bandId);
  if (!band) throw new AppError(404, 'Band not found');
  // Only check membership; we never tell the admin whether an account exists for the email.
  const existingUser = await User.findOne({ email }).select('_id');
  if (existingUser) {
    const isMember = band.members.some((member) => member.userId.toString() === existingUser.id);
    if (isMember) throw new AppError(409, 'Already a member');
  }
  // One pending invite per band+email: a repeat invite updates role, inviter and expiry.
  await Invite.findOneAndUpdate(
    { bandId, email, status: 'pending' },
    {
      $set: {
        role,
        invitedBy: inviterId,
        expiresAt: new Date(Date.now() + INVITE_LIFETIME_MS),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true, runValidators: true },
  );
}

// List a band's pending, unexpired invitations for its admins.
export async function listBandInvites(bandId: string) {
  const invites = await Invite.find({
    bandId,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .populate('invitedBy', 'name');
  return invites.map((invite) => ({
    _id: invite.id,
    email: invite.email,
    role: invite.role,
    inviterName: inviterName(invite.invitedBy),
    expiresAt: invite.expiresAt,
  }));
}

// Cancel one pending invitation of this band.
export async function cancelInvite(bandId: string, inviteId: string) {
  const invite = await Invite.findOneAndUpdate(
    { _id: inviteId, bandId, status: 'pending' },
    { $set: { status: 'cancelled' } },
  );
  if (!invite) throw new AppError(404, 'Invitation not found');
}

// Load the logged-in user's email (lowercase) or fail.
async function userEmail(userId: string) {
  const user = await User.findById(userId).select('email');
  if (!user) throw new AppError(401, 'Authentication required');
  return user.email.toLowerCase();
}

// List invitations addressed to the logged-in user, with only the safe fields.
export async function listMyInvites(userId: string) {
  const email = await userEmail(userId);
  const invites = await Invite.find({
    email,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  })
    .populate('bandId', 'name')
    .populate('invitedBy', 'name');
  return invites
    .filter((invite) => invite.bandId)
    .map((invite) => ({
      inviteId: invite.id,
      bandName: (invite.bandId as unknown as { name: string }).name,
      role: invite.role,
      inviterName: inviterName(invite.invitedBy),
      expiresAt: invite.expiresAt,
    }));
}

// Atomically switch an invitation from pending to a new status, only if it is the user's and still valid.
async function claimInvite(userId: string, inviteId: string, status: 'accepted' | 'declined') {
  const email = await userEmail(userId);
  let invite;
  try {
    invite = await Invite.findOneAndUpdate(
      { _id: inviteId, email, status: 'pending', expiresAt: { $gt: new Date() } },
      { $set: { status } },
      { returnDocument: 'after' },
    );
  } catch {
    // A badly formed id lands here; answer exactly like any other failure.
    invite = null;
  }
  if (!invite) throw new AppError(404, INVITE_NOT_FOUND);
  return invite;
}

// Accept an invitation: mark it accepted, then add the user to the band once.
export async function acceptInvite(userId: string, inviteId: string) {
  // Step 1 only succeeds for one click, because it needs status "pending".
  const invite = await claimInvite(userId, inviteId, 'accepted');
  // Step 2 never adds a second entry for the same user ($ne guard).
  await Band.updateOne(
    { _id: invite.bandId, 'members.userId': { $ne: userId } },
    { $push: { members: { userId, role: invite.role } } },
  );
  const band = await Band.findOne({ _id: invite.bandId, 'members.userId': userId }).populate(
    'members.userId',
    'name email',
  );
  if (!band) throw new AppError(404, INVITE_NOT_FOUND);
  return band;
}

// Decline an invitation.
export async function declineInvite(userId: string, inviteId: string) {
  await claimInvite(userId, inviteId, 'declined');
}
