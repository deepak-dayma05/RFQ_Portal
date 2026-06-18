import fs from 'fs';
import path from 'path';
import type { Equipment } from '@rfq-portal/shared';

const filePath = path.resolve(__dirname, '../data/equipment.json');

function loadFromFile(): Equipment[] {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data) as Equipment[];
  } catch (err) {
    console.error('Error loading equipment from file:', err);
    return [];
  }
}

function saveToFile(equipment: Equipment[]): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(equipment, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving equipment to file:', err);
  }
}

export const equipmentStore = {
  findAll(): Equipment[] {
    return loadFromFile();
  },

  findBySku(sku: string): Equipment | null {
    return loadFromFile().find(e => e.sku === sku) ?? null;
  },

  /** Build a quick-lookup Map (needed by pricing engine) */
  buildMap(): Map<string, Equipment> {
    return new Map(loadFromFile().map(e => [e.sku, e]));
  },

  /** Create or update an equipment item */
  save(eq: Equipment): Equipment {
    const equipment = loadFromFile();
    const idx = equipment.findIndex(e => e.sku === eq.sku);
    if (idx > -1) {
      equipment[idx] = eq;
    } else {
      equipment.push(eq);
    }
    saveToFile(equipment);
    return eq;
  },

  /** Delete an equipment item by SKU. Returns true if deleted. */
  delete(sku: string): boolean {
    const equipment = loadFromFile();
    const filtered = equipment.filter(e => e.sku !== sku);
    if (filtered.length === equipment.length) return false;
    saveToFile(filtered);
    return true;
  },
};
