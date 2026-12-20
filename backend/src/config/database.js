import mongoose from 'mongoose';
import { env, getIntegrationReadiness } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export const isDatabaseConnected = () => mongoose.connection.readyState === 1;

export const getDatabaseStatus = () => {
  if (!getIntegrationReadiness().mongodb) {
    return 'unconfigured';
  }
  return READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
};

export const connectDatabase = async () => {
  if (!getIntegrationReadiness().mongodb) {
    console.warn(
      '[DB] MONGODB_URI is not configured. Running without database persistence (configure backend/.env to enable auth and reviews).'
    );
    return false;
  }

  mongoose.connection.on('error', (error) => {
    console.error('[DB] MongoDB connection error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log('[DB] Connected to MongoDB successfully.');
    return true;
  } catch (error) {
    console.error('[DB] Failed to connect to MongoDB:', error.message);
    return false;
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    console.log('[DB] MongoDB connection closed cleanly.');
  }
};
