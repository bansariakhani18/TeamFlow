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

  const primaryUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/teamflow';
  const isServerless = Boolean(process.env.VERCEL);

  if (!cached.promise) {
    cached.promise = mongoose.connect(primaryUri).then((conn) => {
      console.log(`MongoDB Connected: ${conn.connection.host}:${conn.connection.port || '27017'}/${conn.connection.name}`);
      return conn;
    });
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    console.warn(`Primary MongoDB connection notice: ${error.message}`);
    // If remote connection fails locally, fall back to local MongoDB outside serverless/production
    if (
      !isServerless &&
      process.env.NODE_ENV !== 'production' &&
      !primaryUri.includes('127.0.0.1') &&
      !primaryUri.includes('localhost')
    ) {
      console.log('Attempting local MongoDB connection (mongodb://127.0.0.1:27017/teamflow)...');
      try {
        const localConn = await mongoose.connect('mongodb://127.0.0.1:27017/teamflow');
        cached.conn = localConn;
        console.log(`MongoDB Connected (local instance): ${localConn.connection.host}/${localConn.connection.name}`);
        return localConn;
      } catch (localErr) {
        console.error(`MongoDB connection error: ${localErr.message}`);
      }
    }

    if (isServerless) {
      throw error;
    }
    process.exit(1);
  }
};

export default connectDB;
