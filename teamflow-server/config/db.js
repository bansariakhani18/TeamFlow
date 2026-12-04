import dns from 'node:dns';
import mongoose from 'mongoose';

// Ensure Google DNS is used for MongoDB Atlas SRV resolution
try {
  dns.setServers(['8.8.8.8', '8.8.4.4']);
} catch {
  // Graceful fallback
}
dns.setDefaultResultOrder('ipv4first');

let cached = globalThis.__mongooseCache;
if (!cached) {
  cached = globalThis.__mongooseCache = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (cached.promise) {
    return cached.promise;
  }

  const primaryUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/teamflow';
  const isServerless = Boolean(process.env.VERCEL);

  cached.promise = (async () => {
    try {
      const conn = await mongoose.connect(primaryUri);
      cached.conn = conn;
      console.log(`MongoDB Connected: ${conn.connection.host}:${conn.connection.port || '27017'}/${conn.connection.name}`);
      return conn;
    } catch (error) {
      console.warn(`Primary MongoDB connection notice: ${error.message}`);
      // Fallback to local MongoDB only outside Vercel/production
      if (
        !isServerless &&
        process.env.NODE_ENV !== 'production' &&
        !primaryUri.includes('127.0.0.1') &&
        !primaryUri.includes('localhost')
      ) {
        console.log('Attempting local MongoDB connection (mongodb://127.0.0.1:27017/teamflow)...');
        const localConn = await mongoose.connect('mongodb://127.0.0.1:27017/teamflow');
        cached.conn = localConn;
        console.log(`MongoDB Connected (local instance): ${localConn.connection.host}/${localConn.connection.name}`);
        return localConn;
      }
      throw error;
    } finally {
      if (mongoose.connection.readyState !== 1) {
        cached.promise = null;
      }
    }
  })();

  return cached.promise;
};

export default connectDB;
