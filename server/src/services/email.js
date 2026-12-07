import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let transporter;
export const outbox = []; // populated in test mode so tests can read tokens

function getTransport() {
  if (transporter !== undefined) return transporter;
  transporter = env.smtp.host
    ? nodemailer.createTransport({ host: env.smtp.host, port: env.smtp.port, secure: env.smtp.secure, auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined })
    : null;
  return transporter;
}

export const emailConfigured = () => Boolean(env.smtp.host);

const layout = (title, body) => `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px">
<h2 style="color:#0f766e;margin-top:0">SomaSmart</h2><h3>${title}</h3>${body}
<p style="color:#6b7280;font-size:12px;margin-top:24px">Learn. Practice. Improve. Succeed.</p></div>`;

export async function sendEmail({ to, subject, html, text }) {
  const message = { from: env.smtp.from, to, subject, html: layout(subject, html), text: text || subject };
  if (env.isTest) { outbox.push(message); return true; }
  const t = getTransport();
  if (!t) {
    logger.info(`[email disabled — SMTP not configured] To: ${to} | ${subject}\n${text || html.replace(/<[^>]+>/g, ' ')}`);
    return false;
  }
  try {
    await t.sendMail(message);
    return true;
  } catch (e) {
    logger.error('Email send failed:', e.message);
    return false; // email is best-effort; never break the request
  }
}

const link = (url, label) => `<p><a href="${url}" style="background:#0f766e;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">${label}</a></p><p style="font-size:12px;color:#6b7280">If the button does not work, copy this link: ${url}</p>`;

export const sendVerificationEmail = (user, token) => {
  const url = `${env.clientUrls[0]}/verify-email/${token}`;
  return sendEmail({ to: user.email, subject: 'Verify your SomaSmart account', html: `<p>Hello ${user.name},</p><p>Please confirm your email address.</p>${link(url, 'Verify email')}`, text: `Verify your email: ${url}` });
};
export const sendResetEmail = (user, token) => {
  const url = `${env.clientUrls[0]}/reset-password/${token}`;
  return sendEmail({ to: user.email, subject: 'Reset your SomaSmart password', html: `<p>Hello ${user.name},</p><p>We received a request to reset your password. This link expires in 1 hour. If you did not ask for this, ignore this email.</p>${link(url, 'Reset password')}`, text: `Reset your password: ${url}` });
};
