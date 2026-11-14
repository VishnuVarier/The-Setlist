import { Schema, model, type InferSchemaType } from 'mongoose';
import { SECTION_TYPES } from '@setlist/shared/songs';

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
  // Lineup entries whose notation tab was deleted on purpose (no tab until it is added again).
  removedNotations: [
    {
      _id: false,
      instrument: { type: String, required: true },
      performerId: { type: String, required: true },
    },
  ],
  // When true, the capo "-" / "+" buttons move every guitar tab of the song together.
  capoLinked: { type: Boolean, default: true },
  views: [
    {
      instrument: { type: String, required: true },
      // A performer's own tab (user id string); empty means the shared view of the instrument.
      performerId: { type: String, required: false },
      // "sounding" = concert chords (what sounds); "shapes" = the shapes played with a capo.
      chordMode: { type: String, enum: ['sounding', 'shapes'], default: 'sounding' },
      // Shapes mode only: the capo the shapes were written for (0-11).
      writtenCapo: { type: Number, min: 0, max: 11, default: 0 },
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
            // "divider" is a song title that groups the sections below it; "other" is legacy.
            enum: SECTION_TYPES,
          },
          label: String,
          order: Number,
          content: String,
          // Optional performer notes, e.g. "start after the drum fill".
          notes: String,
          // The heading of a "divider" (song title) or a legacy "other" section.
          customTitle: { type: String, maxlength: 60, trim: true },
        },
      ],
    },
  ],
});

export type SongDocument = InferSchemaType<typeof songSchema>;
export const Song = model('Song', songSchema);
