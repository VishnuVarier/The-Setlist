import { Schema, model, type InferSchemaType } from 'mongoose';

const songSchema = new Schema({
  bandId: { type: Schema.Types.ObjectId, ref: 'Band', required: true },
  // null once the creator has deleted their account; the song stays with the band.
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: false, default: null },
  title: { type: String, required: true },
  artist: String,
  originalKey: { type: String, required: true },
  baseScaleSystem: { type: String, enum: ['western', 'carnatic'], required: true },
  baseRaga: String,
  tempo: Number,
  timeSignature: String,
  durationSeconds: { type: Number, min: 0, required: false },
  lineup: [
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      instrument: { type: String, required: true },
    },
  ],
  views: [
    {
      instrument: { type: String, required: true },
      type: { type: String, enum: ['chords', 'lyrics', 'notation', 'notes'], required: true },
      // Guitar views only: capo fret (0 = no capo).
      capo: { type: Number, min: 0, max: 11, required: false },
      // Guitar views only: a short note about the guitar tone, e.g. "Clean, light chorus".
      tone: { type: String, maxlength: 200, required: false },
      sections: [
        {
          id: String,
          type: {
            type: String,
            enum: ['verse', 'chorus', 'bridge', 'instrumental', 'intro', 'outro', 'other'],
          },
          label: String,
          order: Number,
          content: String,
          // Optional performer notes, e.g. "start after the drum fill".
          notes: String,
          // Only used when type is "other": a custom heading, e.g. "Back to Black - Verse".
          customTitle: { type: String, maxlength: 60, trim: true },
        },
      ],
    },
  ],
});

export type SongDocument = InferSchemaType<typeof songSchema>;
export const Song = model('Song', songSchema);
