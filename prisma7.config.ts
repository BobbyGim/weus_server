import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// CLI(migrate/db pull)는 세션 풀러(5432)를 쓴다. 앱 런타임은 DATABASE_URL(트랜잭션 풀러)
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env['DIRECT_URL'] },
});
