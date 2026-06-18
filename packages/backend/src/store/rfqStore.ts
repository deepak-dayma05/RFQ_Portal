import fs from 'fs';
import path from 'path';
import type { RFQ } from '@rfq-portal/shared';

const filePath = path.resolve(__dirname, '../data/rfqs.json');

// Helper to load RFQs from the JSON file
function loadFromFile(): Omit<RFQ, 'status'>[] {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Error loading RFQs from file:', err);
    return [];
  }
}

// Helper to save RFQs to the JSON file
function saveToFile(rfqs: Omit<RFQ, 'status'>[]): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(rfqs, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving RFQs to file:', err);
  }
}

export const rfqStore = {
  save(rfq: Omit<RFQ, 'status'>): void {
    const rfqs = loadFromFile();
    const existingIndex = rfqs.findIndex(r => r.id === rfq.id);
    if (existingIndex > -1) {
      rfqs[existingIndex] = rfq;
    } else {
      rfqs.push(rfq);
    }
    saveToFile(rfqs);
  },

  findById(id: string): RFQ | null {
    const rfqs = loadFromFile();
    const rfq = rfqs.find(r => r.id === id);
    if (!rfq) return null;
    // Derive status on read — never stored, always reflects current reality
    const status = new Date() > new Date(rfq.expiresAt) ? 'expired' : 'active';
    return { ...rfq, status };
  },

  /** List all RFQs (with live-derived status) */
  findAll(): RFQ[] {
    const rfqs = loadFromFile();
    return rfqs.map(rfq => {
      const status = new Date() > new Date(rfq.expiresAt) ? 'expired' : 'active';
      return { ...rfq, status };
    });
  },

  /** Delete an RFQ by ID */
  delete(id: string): boolean {
    const rfqs = loadFromFile();
    const filtered = rfqs.filter(r => r.id !== id);
    if (filtered.length === rfqs.length) {
      return false;
    }
    saveToFile(filtered);
    return true;
  },
};
