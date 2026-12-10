import type { RequestHandler } from 'express';

export const NOINDEX = 'noindex, nofollow';

export const noIndex: RequestHandler = (_req, res, next) => {
  res.setHeader('X-Robots-Tag', NOINDEX);
  next();
};
