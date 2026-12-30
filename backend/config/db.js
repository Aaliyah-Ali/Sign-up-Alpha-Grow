const mongoose = require('mongoose');
require('dotenv').config();

// Cache the connection across serverless invocations (Vercel) to avoid exhausting Atlas connections.
let cachedPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI environment variable is not configured.');
  }
  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(uri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 10000,
      })
      .then((m) => {
        console.log('MongoDB Connected Successfully!');
        return m.connection;
      })
      .catch((err) => {
        cachedPromise = null;
        throw err;
      });
  }
  return cachedPromise;
}

module.exports = connectDB;
