import { json } from 'express';
import type { NextFunction, Request, Response } from 'express';

/** The request carries base64 files (up to 10 MB decoded), so this route gets a bigger limit than the global one. */
const parseJson = json({ limit: '14mb' });

// Wrapped on purpose: Nest skips its own JSON parser when a layer named "jsonParser" is already
// mounted, which would leave every other route without a body.
export const recognizeBodyParser = (req: Request, res: Response, next: NextFunction) => parseJson(req, res, next);

const TOO_LARGE_MESSAGE = 'Можна до 10 зображень або один PDF, разом до 10 МБ';
const UNREADABLE_MESSAGE = 'Не вдалося прочитати запит';

/** Turns body parser errors into JSON answers in the owner's language. */
export const recognizeBodyErrors = (error: Error, _req: Request, res: Response, next: NextFunction) => {
  const type = (error as { type?: string }).type;
  if (type === 'entity.too.large') {
    res.status(413).json({ statusCode: 413, message: TOO_LARGE_MESSAGE });
    return;
  }
  if (type === 'entity.parse.failed') {
    res.status(400).json({ message: UNREADABLE_MESSAGE });
    return;
  }
  next(error);
};
