// Local dev MongoDB (no install needed): npm run dev:db  -> mongodb://127.0.0.1:27017/somasmart, data kept in server/.data
import { MongoMemoryServer } from 'mongodb-memory-server';
import fs from 'fs';
fs.mkdirSync('.data', { recursive: true });
const m = await MongoMemoryServer.create({ instance: { port: 27017, dbPath: '.data', storageEngine: 'wiredTiger' } });
console.log('Dev MongoDB ready at', m.getUri());
process.on('SIGINT', async () => { await m.stop(); process.exit(0); });
setInterval(() => {}, 1 << 30);
