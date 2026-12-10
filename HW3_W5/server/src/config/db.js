import mongoose from 'mongoose';

export async function connectDb(uri) {
  mongoose.set('strictQuery', true);
  // Mongoose 8: do NOT pass useNewUrlParser / useUnifiedTopology (both were removed).
  await mongoose.connect(uri);
  console.info(`[db] connected to "${mongoose.connection.name}"`);
}