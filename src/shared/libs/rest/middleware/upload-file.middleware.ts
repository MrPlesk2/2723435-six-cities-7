import { mkdirSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NextFunction, Request, RequestHandler, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import mime from 'mime-types';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { HttpError } from '../http-error.js';
import { Middleware } from '../middleware.interface.js';

type UploadFileOptions = {
  signatures?: Readonly<Record<string, Buffer>>;
  maxFileSize?: number;
  required?: boolean;
};

export class UploadFileMiddleware implements Middleware {
  private readonly upload: RequestHandler;

  constructor(uploadDirectory: string, fieldName: string, private readonly options: UploadFileOptions = {}) {
    const destination = resolve(uploadDirectory);
    mkdirSync(destination, { recursive: true });

    const storage = multer.diskStorage({
      destination,
      filename: (_request, file, callback) => {
        const detectedExtension = mime.extension(file.mimetype);
        if (!detectedExtension) {
          callback(new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Unknown file type'), '');
          return;
        }
        const fileExtension = detectedExtension === 'jpeg' ? 'jpg' : detectedExtension;
        callback(null, `${nanoid()}.${fileExtension}`);
      },
    });

    this.upload = multer({
      storage,
      limits: options.maxFileSize ? { fileSize: options.maxFileSize } : undefined,
      fileFilter: (_request, file, callback) => {
        if (options.signatures && !options.signatures[file.mimetype]) {
          callback(new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Unsupported file type'));
          return;
        }
        callback(null, true);
      },
    }).single(fieldName);
  }

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    await new Promise<void>((resolveUpload, reject) => {
      this.upload(request, response, (error?: unknown) => error ? reject(error) : resolveUpload());
    });
    if (!request.file && this.options.required !== false) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'File is required');
    }
    if (request.file && this.options.signatures) {
      const signature = this.options.signatures[request.file.mimetype];
      const file = await open(request.file.path, 'r');
      try {
        const header = Buffer.alloc(signature.length);
        const { bytesRead } = await file.read(header, 0, header.length, 0);
        if (bytesRead !== signature.length || !header.equals(signature)) {
          throw new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'File content does not match its type');
        }
      } finally {
        await file.close();
      }
    }
    next();
  }
}
