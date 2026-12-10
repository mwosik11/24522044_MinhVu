import { Router } from 'express';
import { CASE_TIMELINE } from '../data/caseTimeline.js';

export const caseRouter = Router();

// GET /api/v2/case/ban-log — static, sourced milestones (cacheable for 5 minutes)
caseRouter.get('/ban-log', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ events: CASE_TIMELINE });
});