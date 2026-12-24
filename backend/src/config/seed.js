import { openDatabase, seedDatabase } from './database.js';
import { env } from './env.js';

const db = openDatabase(env.databasePath);
console.log(seedDatabase(db) ? 'Seeded the meme challenge.' : 'A meme already exists; nothing to seed.');
db.close();
