import { Router } from 'express';
import { z } from 'zod';
import { departmentStore } from '../store/departmentStore';

const router = Router();

const DepartmentSchema = z.object({
  id:           z.string().min(1, 'id is required'),
  name:         z.string().min(1, 'name is required'),
  state:        z.string().length(2, 'state must be a 2-letter code').toUpperCase(),
  contractTier: z.enum(['federal', 'state', 'municipal']),
});

/** GET /departments — return all departments */
router.get('/', (_req, res) => {
  res.json({ data: departmentStore.findAll() });
});

/** GET /departments/:id — return one department by ID */
router.get('/:id', (req, res) => {
  const dept = departmentStore.findById(req.params.id);
  if (!dept) {
    return res.status(404).json({ error: 'Department not found' });
  }
  return res.json({ data: dept });
});

/** POST /departments — create a new department */
router.post('/', (req, res) => {
  const parse = DepartmentSchema.safeParse(req.body);
  if (!parse.success) {
    const issue = parse.error.issues[0];
    return res.status(400).json({
      error:   'Validation failed',
      details: `${issue.path.join('.')}: ${issue.message}`,
    });
  }

  const dept = parse.data;

  // Ensure ID uniqueness
  if (departmentStore.findById(dept.id)) {
    return res.status(409).json({
      error:   'Conflict',
      details: `A department with id '${dept.id}' already exists`,
    });
  }

  const saved = departmentStore.save(dept);
  return res.status(201).json({ data: saved });
});

/** PUT /departments/:id — update an existing department */
router.put('/:id', (req, res) => {
  const existing = departmentStore.findById(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Department not found' });
  }

  const merged = { ...existing, ...req.body, id: req.params.id };
  const parse = DepartmentSchema.safeParse(merged);
  if (!parse.success) {
    const issue = parse.error.issues[0];
    return res.status(400).json({
      error:   'Validation failed',
      details: `${issue.path.join('.')}: ${issue.message}`,
    });
  }

  const saved = departmentStore.save(parse.data);
  return res.json({ data: saved });
});

/** DELETE /departments/:id — delete a department */
router.delete('/:id', (req, res) => {
  const deleted = departmentStore.delete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Department not found' });
  }
  return res.json({ data: { success: true } });
});

export default router;
