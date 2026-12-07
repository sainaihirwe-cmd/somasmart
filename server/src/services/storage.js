import fs from 'fs/promises';
import fssync from 'fs';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ALLOWED_UPLOAD_MIME } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

const useCloudinary = () => Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);
if (useCloudinary()) cloudinary.config({ cloud_name: env.cloudinary.cloudName, api_key: env.cloudinary.apiKey, api_secret: env.cloudinary.apiSecret, secure: true });

export const storageProvider = () => (useCloudinary() ? 'cloudinary' : 'local');
const uploadRoot = () => path.resolve(env.uploadDir);

// Verify the real file signature, not just the client-declared MIME type.
function matchesSignature(buf, mime) {
  const hex = buf.subarray(0, 8).toString('hex');
  if (mime === 'application/pdf') return buf.subarray(0, 5).toString() === '%PDF-';
  if (mime === 'image/png') return hex.startsWith('89504e47');
  if (mime === 'image/jpeg') return hex.startsWith('ffd8ff');
  if (mime.includes('openxmlformats')) return hex.startsWith('504b0304');
  if (mime === 'application/msword' || mime === 'application/vnd.ms-powerpoint') return hex.startsWith('d0cf11e0');
  return false;
}

export async function saveFile(file) {
  if (!file) throw ApiError.badRequest('No file uploaded');
  if (!matchesSignature(file.buffer, file.mimetype)) throw ApiError.badRequest('File content does not match its declared type');
  const ext = ALLOWED_UPLOAD_MIME[file.mimetype];
  const base = { mimeType: file.mimetype, size: file.size, originalName: file.originalname.slice(0, 200) };

  if (useCloudinary()) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'somasmart/resources', resource_type: 'raw', type: 'authenticated', public_id: `${crypto.randomUUID()}.${ext}` },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(file.buffer);
    });
    return { ...base, storage: 'cloudinary', publicId: result.public_id, url: result.secure_url };
  }

  await fs.mkdir(uploadRoot(), { recursive: true });
  const name = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(uploadRoot(), name), file.buffer);
  return { ...base, storage: 'local', publicId: name };
}

/** Returns { redirect } for cloud files or { path } for local ones. Authorization is checked by the caller. */
export function resolveFile(file) {
  if (file.storage === 'cloudinary') {
    return { redirect: cloudinary.url(file.publicId, { resource_type: 'raw', type: 'authenticated', sign_url: true, secure: true }) };
  }
  const p = path.join(uploadRoot(), path.basename(file.publicId)); // basename blocks path traversal
  if (!fssync.existsSync(p)) throw ApiError.notFound('File is missing from storage');
  return { path: p };
}

export async function deleteFile(file) {
  if (!file?.publicId) return;
  try {
    if (file.storage === 'cloudinary') await cloudinary.uploader.destroy(file.publicId, { resource_type: 'raw', type: 'authenticated' });
    else await fs.unlink(path.join(uploadRoot(), path.basename(file.publicId)));
  } catch { /* best effort */ }
}
