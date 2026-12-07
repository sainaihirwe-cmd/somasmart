import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { AiUsage } from '../models/index.js';

export const aiConfigured = () => Boolean(env.ai.apiKey);

const SYSTEM_PROMPT = `You are SomaSmart's learning assistant for secondary-school students in Rwanda (O-Level and A-Level).
- Explain concepts clearly, step by step, using simple language and local examples where helpful. Reply in the language the student writes in (English or Kinyarwanda).
- Prefer guiding questions, hints and worked examples of SIMILAR problems over handing over final answers. If a student pastes an exam question that looks like part of a live test, encourage them to try it themselves and give hints only.
- You can create practice questions with answers revealed only when asked.
- Do not claim to have verified scholarship, admission or deadline information. For scholarships, tell the student to check the official website of the provider.
- If you are unsure, say so. Never invent facts, sources or statistics.
- Keep answers concise and age-appropriate.`;

const todayKey = () => new Date().toISOString().slice(0, 10);

export async function checkAndCountUsage(userId) {
  const day = todayKey();
  const usage = await AiUsage.findOneAndUpdate({ user: userId, day }, { $setOnInsert: { count: 0 } }, { upsert: true, returnDocument: 'after' });
  if (usage.count >= env.ai.dailyLimit) throw new ApiError(429, `Daily assistant limit reached (${env.ai.dailyLimit} messages). Try again tomorrow.`);
  await AiUsage.updateOne({ _id: usage._id }, { $inc: { count: 1 } });
  return { used: usage.count + 1, limit: env.ai.dailyLimit };
}

export async function askAssistant({ message, history = [], context }) {
  if (!aiConfigured()) throw new ApiError(503, 'The AI assistant is not configured on this server.');
  const system = context ? `${SYSTEM_PROMPT}\nCurrent context: ${context}` : SYSTEM_PROMPT;
  const msgs = [...history.slice(-10), { role: 'user', content: message }];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    let res;
    if (env.ai.provider === 'openai') {
      res = await fetch(`${env.ai.baseUrl || 'https://api.openai.com/v1'}/chat/completions`, {
        method: 'POST', signal: controller.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${env.ai.apiKey}` },
        body: JSON.stringify({ model: env.ai.model, max_tokens: 800, messages: [{ role: 'system', content: system }, ...msgs] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `AI provider error ${res.status}`);
      return data.choices?.[0]?.message?.content?.trim() || '';
    }
    res = await fetch(`${env.ai.baseUrl || 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST', signal: controller.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.ai.apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env.ai.model, max_tokens: 800, system, messages: msgs }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `AI provider error ${res.status}`);
    return data.content?.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim() || '';
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(502, e.name === 'AbortError' ? 'The AI service timed out. Please try again.' : 'The AI service is currently unavailable. Please try again later.');
  } finally {
    clearTimeout(timer);
  }
}
