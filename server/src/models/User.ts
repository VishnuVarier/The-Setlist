import { Schema, model, type InferSchemaType } from 'mongoose';

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  defaultInstrument: { type: String, required: false },
  refreshTokens: { type: [String], default: [] },
  // True when an administrator set a temporary password the user must replace.
  mustChangePassword: { type: Boolean, default: false },
  // A disabled account cannot sign in or use the API.
  disabled: { type: Boolean, default: false },
});

export type UserDocument = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
