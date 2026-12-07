import multer from 'multer';
import { env } from '../config/env.js';
import { ALLOWED_UPLOAD_MIME } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';

export const uploadSingle = (field = 'file') =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_UPLOAD_MIME[file.mimetype]) return cb(ApiError.badRequest('Unsupported file type. Allowed: PDF, Word, PowerPoint, PNG, JPG.'));
      cb(null, true);
    },
  }).single(field);
