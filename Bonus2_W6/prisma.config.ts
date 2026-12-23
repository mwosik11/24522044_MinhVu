import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL is only needed by commands that touch a database (migrate, seed, studio).
// `prisma generate` and `prisma validate` work without it, so CI can generate the client first.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    url: process.env['DATABASE_URL'] ?? '',
    ...(process.env['SHADOW_DATABASE_URL'] ? { shadowDatabaseUrl: process.env['SHADOW_DATABASE_URL'] } : {})
  }
});
