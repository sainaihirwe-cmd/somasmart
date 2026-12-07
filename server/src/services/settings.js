import { Setting } from '../models/index.js';

export async function getSettings() {
  let s = await Setting.findOne({ key: 'platform' });
  if (!s) s = await Setting.create({ key: 'platform' });
  return s;
}
