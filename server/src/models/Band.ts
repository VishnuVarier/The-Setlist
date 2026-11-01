import { Schema, model, type InferSchemaType } from 'mongoose';

const bandSchema = new Schema({
  name: { type: String, required: true, trim: true },
  members: [
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      role: { type: String, enum: ['admin', 'member', 'viewer'], required: true },
      instrument: { type: String, required: false },
    },
  ],
  // Instruments this band uses (lineup dropdowns, view tabs). Always at least one.
  instruments: { type: [String], default: undefined },
  photo: { data: { type: Buffer, select: false }, contentType: { type: String, select: false } },
  createdAt: { type: Date, default: Date.now },
});

export type BandDocument = InferSchemaType<typeof bandSchema>;
export const Band = model('Band', bandSchema);
