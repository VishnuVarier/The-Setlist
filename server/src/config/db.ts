import mongoose from 'mongoose';
import { env } from './env.js';

// Open the MongoDB connection used by the application.
export async function connectToDatabase() {
  await mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DB_NAME, serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected to database: ${env.MONGODB_DB_NAME}`);
}
