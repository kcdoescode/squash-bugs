const mongoose = require('mongoose');

let listenersRegistered = false;

const connectDB = async () => {
  if (!listenersRegistered) {
    listenersRegistered = true;
    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected. Waiting for reconnection...');
    });
    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconnected successfully.');
    });
  }

  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Database Connection Error: ${error.message}`);
    process.exit(1); // Stop the server if the database connection fails
  }
};

module.exports = connectDB;