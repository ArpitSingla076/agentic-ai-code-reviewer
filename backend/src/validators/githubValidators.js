import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdString = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid resource identifier.');

export const repositoryIdParamsSchema = z.object({
  params: z.object({
    repositoryId: objectIdString,
  }),
});

export const pullRequestIdParamsSchema = z.object({
  params: z.object({
    pullRequestId: objectIdString,
  }),
});
