import mongoose from 'mongoose';

const rateLimitBucketSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  count: { type: Number, default: 0 },
  resetAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }
});

const RateLimitBucket = mongoose.model('RateLimitBucket', rateLimitBucketSchema);
export default RateLimitBucket;
