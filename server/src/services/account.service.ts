import bcrypt from 'bcryptjs';
import { Band } from '../models/Band.js';
import { Invite } from '../models/Invite.js';
import { Setlist } from '../models/Setlist.js';
import { Song } from '../models/Song.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { deleteBand } from './band.service.js';
import { disconnectUserSockets, emitSetlistChange } from '../sockets/index.js';

const ONLY_ADMIN_REASON =
  'You are the only admin. Make another member an admin or delete the band first.';

// Work out what deleting this account would do. Used by the preview AND re-run before deleting.
async function buildDeletionPlan(userId: string) {
  const bands = await Band.find({ 'members.userId': userId }).select('name members');
  const blockers: Array<{ bandId: string; bandName: string; reason: string }> = [];
  const bandsToLeave: Array<{ id: string; name: string; isAdmin: boolean }> = [];
  const bandsToDelete: Array<{ id: string; name: string }> = [];
  for (const band of bands) {
    const me = band.members.find((member) => member.userId.toString() === userId);
    const others = band.members.filter((member) => member.userId.toString() !== userId);
    const otherAdmins = others.filter((member) => member.role === 'admin');
    if (!others.length) {
      // Only member: the band (with its setlists, songs and invites) is deleted.
      bandsToDelete.push({ id: band.id, name: band.name });
    } else if (me?.role === 'admin' && !otherAdmins.length) {
      // Leaving would break the "at least one admin" rule.
      blockers.push({ bandId: band.id, bandName: band.name, reason: ONLY_ADMIN_REASON });
    } else {
      bandsToLeave.push({ id: band.id, name: band.name, isAdmin: me?.role === 'admin' });
    }
  }
  const pendingInvitesToCancel = await Invite.countDocuments({
    invitedBy: userId,
    status: 'pending',
  });
  return { blockers, bandsToLeave, bandsToDelete, pendingInvitesToCancel };
}

// Return the deletion preview shown in the client's confirm dialog.
export async function getDeletionPreview(userId: string) {
  const plan = await buildDeletionPlan(userId);
  return {
    blockers: plan.blockers,
    willLeaveBands: plan.bandsToLeave.map((band) => band.name),
    willDeleteBands: plan.bandsToDelete.map((band) => band.name),
    pendingInvitesToCancel: plan.pendingInvitesToCancel,
  };
}

// Delete the logged-in user's account after re-checking everything on the server.
// Order: memberships first, user document last, so a failure part-way never leaves
// band members pointing at a user that no longer exists (a retry simply continues).
export async function deleteAccount(userId: string, typedEmail: string, currentPassword: string) {
  const user = await User.findById(userId).select('email passwordHash');
  if (!user) throw new AppError(401, 'Authentication required');
  if (typedEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
    throw new AppError(400, 'Email does not match');
  }
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError(400, 'Current password is incorrect');
  }
  const plan = await buildDeletionPlan(userId);
  if (plan.blockers.length) {
    throw new AppError(
      409,
      plan.blockers.map((blocker) => `${blocker.bandName}: ${blocker.reason}`).join(' '),
    );
  }

  // 1. Leave every shared band. Admins are only removed while another admin remains,
  //    so the last-admin rule holds even if roles changed since the check above.
  for (const band of plan.bandsToLeave) {
    const filter = band.isAdmin
      ? {
          _id: band.id,
          members: { $elemMatch: { userId: { $ne: userId }, role: 'admin' } },
        }
      : { _id: band.id };
    const result = await Band.updateOne(filter, { $pull: { members: { userId } } });
    if (band.isAdmin && result.matchedCount === 0) {
      throw new AppError(409, `${band.name}: ${ONLY_ADMIN_REASON}`);
    }
  }

  // 2. Delete bands where this user is the only member (setlists, songs and invites too).
  for (const band of plan.bandsToDelete) {
    const setlists = await Setlist.find({ bandId: band.id }).select('_id bandId');
    await deleteBand(band.id);
    setlists.forEach((setlist) => emitSetlistChange(setlist, 'deleted'));
  }

  // 3. Remove the user from song lineups and setlist sharing; keep their songs/setlists.
  await Song.updateMany({ 'lineup.userId': userId }, { $pull: { lineup: { userId } } });
  await Setlist.updateMany({ 'sharedWith.userId': userId }, { $pull: { sharedWith: { userId } } });
  await Setlist.updateMany({ members: userId }, { $pull: { members: userId } });
  await Song.updateMany({ createdBy: userId }, { $set: { createdBy: null } });
  await Setlist.updateMany({ createdBy: userId }, { $set: { createdBy: null } });

  // 4. Cancel invitations the user sent and delete invitations sent to them.
  await Invite.deleteMany({
    $or: [{ invitedBy: userId, status: 'pending' }, { email: user.email.toLowerCase() }],
  });
  await Invite.updateMany({ invitedBy: userId }, { $set: { invitedBy: null } });

  // 5. Drop refresh tokens, then the user. Old access tokens now fail requireAuth (401).
  await User.updateOne({ _id: userId }, { $set: { refreshTokens: [] } });
  await User.deleteOne({ _id: userId });

  // 6. Close the user's live sockets and tell the bands they left that setlists changed.
  disconnectUserSockets(userId);
  const leftBandIds = plan.bandsToLeave.map((band) => band.id);
  const affected = await Setlist.find({ bandId: { $in: leftBandIds } }).select('_id bandId');
  affected.forEach((setlist) => emitSetlistChange(setlist, 'updated'));
  // Only the id is logged, never the email.
  console.info(`Account deleted: ${userId}`);
}
