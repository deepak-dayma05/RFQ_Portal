import { Router } from 'express';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { computePricing } from '../services/pricingEngine';
import { rfqStore } from '../store/rfqStore';
import { departmentStore } from '../store/departmentStore';
import { equipmentStore } from '../store/equipmentStore';
import { ratesStore } from '../store/ratesStore';

const router = Router();

// ─── Zod validation schema ────────────────────────────────────────────────────

const LineItemSchema = z.object({
  sku: z.string().min(1),
  qty: z.number().int().positive({ message: 'qty must be a positive integer' }),
});

const CreateRFQSchema = z.object({
  departmentId: z.string().min(1),
  contactName:  z.string().min(1, { message: 'contactName is required' }),
  lineItems:    z.array(LineItemSchema).min(1, { message: 'At least one line item is required' }),
  preview:      z.boolean().optional(),
});

// ─── GET /rfqs/:id ────────────────────────────────────────────────────────────

router.get('/:id', (req, res) => {
  const rfq = rfqStore.findById(req.params.id);
  if (!rfq) {
    return res.status(404).json({ error: 'RFQ not found' });
  }
  return res.json({ data: rfq });
});

// ─── POST /rfqs ───────────────────────────────────────────────────────────────

router.post('/', (req, res, next) => {
  try {
    // 1. Validate request body
    const parseResult = CreateRFQSchema.safeParse(req.body);
    if (!parseResult.success) {
      const issue = parseResult.error.issues[0];
      return res.status(400).json({
        error:   'Validation failed',
        details: `${issue.path.join('.')}: ${issue.message}`,
      });
    }

    const { departmentId, contactName, lineItems, preview } = parseResult.data;

    // 2. Look up department dynamically
    const department = departmentStore.findById(departmentId);
    if (!department) {
      return res.status(404).json({ error: 'Department not found' });
    }

    // 3. Check for duplicate SKUs
    const skus = lineItems.map(i => i.sku);
    const uniqueSkus = new Set(skus);
    if (uniqueSkus.size !== skus.length) {
      const dup = skus.find((s, idx) => skus.indexOf(s) !== idx);
      return res.status(400).json({
        error:   'Duplicate SKU',
        details: `SKU '${dup}' appears more than once. Update the qty on the existing line item instead.`,
      });
    }

    // 4. Validate all SKUs exist in catalog (dynamic lookup)
    const equipmentMap = equipmentStore.buildMap();
    for (const item of lineItems) {
      if (!equipmentMap.has(item.sku)) {
        return res.status(400).json({
          error:   'Invalid SKU',
          details: `SKU '${item.sku}' not found in catalog`,
        });
      }
    }

    // 5. Compute pricing (server is the single source of truth)
    const rates = ratesStore.get();
    const { snapshots, pricing } = computePricing(lineItems, department, equipmentMap, rates);

    // 6. Build and persist RFQ
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const rfqId     = `rfq-${uuidv4()}`;

    const rfqToStore = {
      id:              rfqId,
      departmentId:    department.id,
      departmentName:  department.name,   // snapshotted
      departmentState: department.state,  // snapshotted
      contactName,
      lineItems:       snapshots,
      pricing,
      createdAt,
      expiresAt,
    };

    if (!preview) {
      rfqStore.save(rfqToStore);
    }

    // 7. Return with live-derived status
    return res.status(201).json({
      data: {
        ...rfqToStore,
        status: 'active',  // always active at creation time
      },
    });
  } catch (err) {
    return next(err);
  }
});

// ─── GET /rfqs (List RFQs with optional department filter) ────────────────────
router.get('/', (req, res, next) => {
  try {
    const { departmentId } = req.query;
    let rfqs = rfqStore.findAll();
    if (typeof departmentId === 'string' && departmentId.trim() !== '') {
      rfqs = rfqs.filter(r => r.departmentId === departmentId);
    }
    return res.json({ data: rfqs });
  } catch (err) {
    return next(err);
  }
});

// ─── DELETE /rfqs/:id (Delete RFQ) ───────────────────────────────────────────
router.delete('/:id', (req, res, next) => {
  try {
    const deleted = rfqStore.delete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'RFQ not found' });
    }
    return res.json({ data: { success: true } });
  } catch (err) {
    return next(err);
  }
});

export default router;
