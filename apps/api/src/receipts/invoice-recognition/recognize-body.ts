import { json } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { codedBody } from '../../common/api-errors.js';

/** The request carries base64 files (up to 10 MB decoded), so this route gets a bigger limit than the global one. */
const parseJson = json({ limit: '14mb' });

// Wrapped on purpose: Nest skips its own JSON parser when a layer named "jsonParser" is already
// mounted, which would leave every other route without a body.
export const recognizeBodyParser = (req: Request, res: Response, next: NextFunction) => parseJson(req, res, next);

/** Turns body parser errors into coded JSON answers. */
export const recognizeBodyErrors = (error: Error, _req: Request, res: Response, next: NextFunction) => {
  const type = (error as { type?: string }).type;
  if (type === 'entity.too.large') {
    const body = codedBody('BODY_TOO_LARGE');
    res.status(body.statusCode).json(body);
    return;
  }
  if (type === 'entity.parse.failed') {
    const body = codedBody('BODY_UNREADABLE');
    res.status(body.statusCode).json(body);
    return;
  }
  next(error);
};
