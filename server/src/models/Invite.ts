import { Schema, model, type InferSchemaType } from 'mongoose';

// How long an invitation stays usable.
export const INVITE_LIFETIME_MS = 14 * 24 * 60 * 60 * 1000;

const inviteSchema = new Schema({
  bandId: { type: Schema.Types.ObjectId, ref: 'Band', required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ['admin', 'member', 'viewer'], required: true },
  // null when the inviter has deleted their account.
  invitedBy: { type: Schema.Types.ObjectId, ref: 'User', required: false, default: null },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined', 'cancelled'],
    default: 'pending',
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    default: () => new Date(Date.now() + INVITE_LIFETIME_MS),
  },
  createdAt: { type: Date, default: Date.now },
});

// Only one pending invitation per band and email address.
inviteSchema.index(
  { bandId: 1, email: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);

export type InviteDocument = InferSchemaType<typeof inviteSchema>;
export const Invite = model('Invite', inviteSchema);
