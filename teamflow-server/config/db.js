import dns from 'node:dns';
import mongoose from 'mongoose';

// Only override DNS servers locally; Vercel's serverless runtime uses its own resolver
if (!process.env.VERCEL) {
  try {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
  } catch {
    // Graceful fallback
  }
  dns.setDefaultResultOrder('ipv4first');
}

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

  const primaryUri =
    process.env.MONGO_URI ||
    process.env.MONGODB_URI ||
    'mongodb://127.0.0.1:27017/teamflow';
  const isServerless = Boolean(process.env.VERCEL);

  if (isServerless && !process.env.MONGO_URI && !process.env.MONGODB_URI) {
    throw new Error('MONGO_URI environment variable is missing in Vercel');
  }

  cached.promise = (async () => {
    try {
      const conn = await mongoose.connect(primaryUri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
      });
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
        const localConn = await mongoose.connect('mongodb://127.0.0.1:27017/teamflow', {
          serverSelectionTimeoutMS: 5000,
          connectTimeoutMS: 5000,
        });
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
