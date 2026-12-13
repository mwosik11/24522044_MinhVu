import express from 'express'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { errorHandler } from '../src/middleware/errorHandler.js'
import { currentUser, requireAuth } from '../src/middleware/requireAuth.js'
import { fakeVerifier } from './helpers.js'

function buildApp(verify = fakeVerifier) {
  const app = express()
  app.get('/private', requireAuth(verify), (req, res) => {
    res.json(currentUser(req))
  })
  app.use(errorHandler)
  return app
}

describe('requireAuth', () => {
  it('returns 401 when the Authorization header is missing', async () => {
    const res = await request(buildApp()).get('/private')
    expect(res.status).toBe(401)
    expect(res.body.error.message).toBe('Missing Bearer token')
  })

  it('returns 401 for a non-Bearer scheme', async () => {
    const res = await request(buildApp()).get('/private').set('Authorization', 'Basic abc')
    expect(res.status).toBe(401)
  })

  it('returns 401 when the token is rejected by Firebase', async () => {
    const res = await request(buildApp()).get('/private').set('Authorization', 'Bearer forged')
    expect(res.status).toBe(401)
    expect(res.body.error.message).toBe('Invalid or expired token')
  })

  it('attaches the verified user and calls the next handler', async () => {
    const res = await request(buildApp()).get('/private').set('Authorization', 'Bearer token-himass')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ uid: 'uid-himass', name: 'Himass' })
  })

  it('never calls the verifier when no token is sent', async () => {
    const verify = vi.fn(fakeVerifier)
    await request(buildApp(verify)).get('/private')
    expect(verify).not.toHaveBeenCalled()
  })
})