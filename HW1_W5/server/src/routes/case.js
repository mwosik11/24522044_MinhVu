import { Router } from 'express';
import { CASE_TIMELINE } from '../data/caseTimeline.js';

export const caseRouter = Router();

// GET /api/v2/case/timeline — static data, cacheable for 5 minutes
caseRouter.get('/timeline', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ banDate: '2026-09-23', events: CASE_TIMELINE });
});