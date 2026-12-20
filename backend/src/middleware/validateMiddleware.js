import { AppError } from '../utils/AppError.js';

export const validate = (schema) => (req, _res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.slice(1).join('.') || issue.path.join('.'),
      message: issue.message,
    }));

    return next(
      new AppError(
        details[0]?.message || 'Invalid request input.',
        400,
        'VALIDATION_ERROR',
        details
      )
    );
  }

  if (result.data.body) req.body = result.data.body;
  if (result.data.query) req.validatedQuery = result.data.query;
  if (result.data.params) req.validatedParams = result.data.params;

  return next();
};
