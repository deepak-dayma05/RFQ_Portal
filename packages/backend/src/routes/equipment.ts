import { Router } from 'express';
import { z } from 'zod';
import { equipmentStore } from '../store/equipmentStore';

const router = Router();

const EquipmentSchema = z.object({
  sku:         z.string().min(1, 'sku is required'),
  name:        z.string().min(1, 'name is required'),
  category:    z.enum(['hoses', 'nozzles', 'protective_gear', 'breathing_apparatus', 'tools']),
  basePrice:   z.number().positive('basePrice must be a positive number'),
  description: z.string().optional(),
});

/** GET /equipment — return full catalog */
router.get('/', (_req, res) => {
  res.json({ data: equipmentStore.findAll() });
});

/** GET /equipment/:sku — return one item by SKU */
router.get('/:sku', (req, res) => {
  const item = equipmentStore.findBySku(req.params.sku);
  if (!item) {
    return res.status(404).json({ error: 'Equipment not found' });
  }
  return res.json({ data: item });
});

/** POST /equipment — create a new equipment item */
router.post('/', (req, res) => {
  const parse = EquipmentSchema.safeParse(req.body);
  if (!parse.success) {
    const issue = parse.error.issues[0];
    return res.status(400).json({
      error:   'Validation failed',
      details: `${issue.path.join('.')}: ${issue.message}`,
    });
  }

  const eq = parse.data;

  // Ensure SKU uniqueness
  if (equipmentStore.findBySku(eq.sku)) {
    return res.status(409).json({
      error:   'Conflict',
      details: `Equipment with SKU '${eq.sku}' already exists`,
    });
  }

  const saved = equipmentStore.save(eq);
  return res.status(201).json({ data: saved });
});

/** PUT /equipment/:sku — update an existing equipment item */
router.put('/:sku', (req, res) => {
  const existing = equipmentStore.findBySku(req.params.sku);
  if (!existing) {
    return res.status(404).json({ error: 'Equipment not found' });
  }

  const merged = { ...existing, ...req.body, sku: req.params.sku };
  const parse = EquipmentSchema.safeParse(merged);
  if (!parse.success) {
    const issue = parse.error.issues[0];
    return res.status(400).json({
      error:   'Validation failed',
      details: `${issue.path.join('.')}: ${issue.message}`,
    });
  }

  const saved = equipmentStore.save(parse.data);
  return res.json({ data: saved });
});

/** DELETE /equipment/:sku — delete equipment by SKU */
router.delete('/:sku', (req, res) => {
  const deleted = equipmentStore.delete(req.params.sku);
  if (!deleted) {
    return res.status(404).json({ error: 'Equipment not found' });
  }
  return res.json({ data: { success: true } });
});

export default router;
