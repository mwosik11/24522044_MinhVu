import mongoose from 'mongoose'
import { createApp } from './app.js'
import { loadEnv } from './config/env.js'
import { createFirebaseVerifier } from './lib/firebaseAdmin.js'
import { createR2Storage } from './lib/r2Storage.js'
import { createMongoPostRepository } from './models/Post.js'

const env = loadEnv()

// Mongoose 6+ ignores the old useNewUrlParser / useUnifiedTopology flags — pass none
await mongoose.connect(env.MONGODB_URI)
console.log(`[db] connected to ${mongoose.connection.name}`)

const app = createApp({
  corsOrigin: env.CORS_ORIGIN,
  verifyToken: createFirebaseVerifier(env),
  storage: createR2Storage({
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucket: env.R2_BUCKET,
    publicBaseUrl: env.CDN_BASE_URL,
    uploadTtlSeconds: env.UPLOAD_URL_TTL_SECONDS,
  }),
  posts: createMongoPostRepository(),
})

const server = app.listen(env.PORT, (error) => {
  if (error) throw error
  console.log(`[api] listening on http://localhost:${env.PORT}`)
})

async function shutdown(signal: string) {
  console.log(`[api] ${signal} received, shutting down`)
  server.close()
  await mongoose.disconnect()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))