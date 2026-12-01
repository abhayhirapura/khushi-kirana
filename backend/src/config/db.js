import mongoose from 'mongoose';
import { config } from './env.js';

const connectDB = async (uriOverride = null) => {
  try {
    const uri = uriOverride || process.env.MONGODB_URI || config.mongoUri;
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: config.nodeEnv === 'test' ? 5000 : 12000
    });
    if (config.nodeEnv !== 'test') {
      console.log(`MongoDB Connected: ${conn.connection.host}`);
    }
    return conn;
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
