import { Router } from 'express';
import { z } from 'zod';
import { ratesStore } from '../store/ratesStore';

const router = Router();

const RateSchema = z.object({
  contractTierDiscounts: z.record(z.string(), z.number().min(0).max(1)),
  stateSurcharges:       z.record(z.string(), z.number().min(0).max(1)),
  bundleDiscount:        z.number().min(0).max(1),
  bundleCategoryThreshold: z.number().int().positive(),
});

/** GET /rates — return the current rates configuration */
router.get('/', (_req, res) => {
  res.json({ data: ratesStore.get() });
});

/** PUT /rates — update the rates configuration */
router.put('/', (req, res) => {
  const parse = RateSchema.safeParse(req.body);
  if (!parse.success) {
    const issue = parse.error.issues[0];
    return res.status(400).json({
      error:   'Validation failed',
      details: `${issue.path.join('.')}: ${issue.message}`,
    });
  }

  const updated = ratesStore.update(parse.data);
  return res.json({ data: updated });
});

export default router;
