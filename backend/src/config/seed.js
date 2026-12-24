import { initDatabase, openDatabase, seedDatabase } from './database.js';
import { env } from './env.js';

const db = openDatabase(env.databaseUrl);
try {
  await initDatabase(db);
  console.log((await seedDatabase(db)) ? 'Seeded the meme challenge.' : 'A meme already exists; nothing to seed.');
} finally {
  await db.end();
}
