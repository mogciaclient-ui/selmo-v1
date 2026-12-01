import { z } from 'zod';

export const optionalReportNumber = z.union([
  z.literal(''), z.literal('-'), z.coerce.number().int().min(0),
]).optional().default('');
