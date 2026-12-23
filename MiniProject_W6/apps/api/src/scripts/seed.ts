import { config as loadEnv } from 'dotenv';

// One .env at the capstone root serves every workspace (a local apps/api/.env still wins).
loadEnv({ path: ['.env', '../../.env'], quiet: true });
import { pathToFileURL } from 'node:url';
import { TRACKED_TEAM_ID } from '@s3t/contracts';
import { closeMongo, connectMongo } from '../db/mongo.js';
import { DossierModel, PetitionModel, PostModel, StreakModel, TeamModel } from '../models/index.js';
import { ensureIndexes } from '../services/mongoRepository.js';
import { rankTable } from '../services/tracker.js';
import { DOSSIERS, TEAMS, WELCOME_POST } from './seedData.js';

/** Idempotent: re-running only inserts what is missing and never resets live counters or tables. */
export async function seed(): Promise<void> {
  await ensureIndexes();
  for (const team of TEAMS) {
    const played = team.won + team.drawn + team.lost;
    await TeamModel.updateOne({ teamId: team.teamId }, { $setOnInsert: { ...team, played, points: team.won * 3 + team.drawn } }, { upsert: true });
  }
  if (!(await StreakModel.exists({ teamId: TRACKED_TEAM_ID }))) {
    const row = rankTable((await TeamModel.find().lean()) as never).find((team) => team.teamId === TRACKED_TEAM_ID);
    await StreakModel.create({ teamId: TRACKED_TEAM_ID, losingStreak: 4, position: row?.position ?? 1, points: row?.points ?? 0, matchId: null, clientRequestId: 'seed-initial-snapshot' });
  }
  for (const { petition, ...dossier } of DOSSIERS) {
    await DossierModel.updateOne({ _id: dossier._id }, { $setOnInsert: { ...dossier, evidence: [] } }, { upsert: true });
    await PetitionModel.updateOne({ _id: petition._id }, { $setOnInsert: { ...petition, dossierId: dossier._id, signatures: 0 } }, { upsert: true });
  }
  await PostModel.updateOne({ authorUid: WELCOME_POST.authorUid, clientRequestId: WELCOME_POST.clientRequestId }, { $setOnInsert: WELCOME_POST }, { upsert: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const uri = process.env['MONGODB_URI'];
  if (!uri) {
    console.error('Set MONGODB_URI first (see .env.example).');
    process.exitCode = 1;
  } else {
    connectMongo(uri)
      .then(seed)
      .then(() => console.warn('Seeded teams, tracker snapshot, dossiers, petitions and the welcome post.'))
      .catch((error: unknown) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
      })
      .finally(() => closeMongo());
  }
}
