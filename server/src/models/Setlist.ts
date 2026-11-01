import { Schema, model, type InferSchemaType } from 'mongoose';

const setlistSchema = new Schema({
  bandId: { type: Schema.Types.ObjectId, ref: 'Band', required: true },
  name: { type: String, required: true },
  venue: String,
  date: Date,
  // Band members playing this setlist (chosen in "Edit setlist").
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  songs: [
    {
      songId: { type: Schema.Types.ObjectId, ref: 'Song' },
      order: Number,
      notes: String,
      transposeSemitones: { type: Number, default: 0 },
    },
  ],
  sharedWith: [{ userId: { type: Schema.Types.ObjectId, ref: 'User' }, canEdit: Boolean }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: false, default: null }, // null once the creator deleted their account
});

export type SetlistDocument = InferSchemaType<typeof setlistSchema>;
export const Setlist = model('Setlist', setlistSchema);
