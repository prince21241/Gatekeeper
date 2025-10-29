import mongoose from 'mongoose';

export async function connectDB(mongoUri: string): Promise<void> {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(mongoUri);
    // eslint-disable-next-line no-console
    console.log(`[DB] Connected to MongoDB`);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[DB] MongoDB connection error:', err);
    process.exit(1);
  }
}


