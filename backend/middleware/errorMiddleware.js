import { sanitizeErrorMessage } from '../services/aiProviderService.js';

export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

export const errorHandler = (err, req, res, next) => {
  const statusCode =
    res.statusCode && res.statusCode !== 200
      ? res.statusCode
      : err.statusCode && err.statusCode >= 400
        ? err.statusCode
        : 500;
  res.status(statusCode).json({
    success: false,
    message: sanitizeErrorMessage(err.message || 'Internal Server Error'),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
