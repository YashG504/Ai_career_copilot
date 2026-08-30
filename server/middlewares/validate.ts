import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { AppError } from '../utils/AppError';

export const validate = (schema: ZodSchema<any>) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const issues = error.issues ?? [];
        const messages = issues.map((issue) =>
          `${issue.path.map(String).join('.')}: ${issue.message}`
        );
        return next(new AppError(messages.join(', '), 400));
      }
      return next(new AppError('Validation failed', 400));
    }
  };
};
