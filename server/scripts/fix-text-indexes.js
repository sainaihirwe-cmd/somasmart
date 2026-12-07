// One-off: rebuild text indexes so a document field named `language` (en / rw) is not mistaken for MongoDB's text-index language override.
// Run once per database:  node scripts/fix-text-indexes.js
import 'dotenv/config';
import mongoose from 'mongoose';
import { User, Course, Resource } from '../src/models/index.js';
await mongoose.connect(process.env.MONGODB_URI);
for (const M of [User, Course, Resource]) {
  const idx = await M.collection.indexes();
  for (const i of idx) if (i.key._fts === 'text' && i.language_override !== 'textSearchLanguage') { await M.collection.dropIndex(i.name); console.log(M.modelName, 'dropped', i.name); }
  await M.createIndexes();
}
await mongoose.disconnect();
