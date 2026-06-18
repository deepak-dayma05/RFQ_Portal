import fs from 'fs';
import path from 'path';
import type { Department } from '@rfq-portal/shared';

const filePath = path.resolve(__dirname, '../data/departments.json');

function loadFromFile(): Department[] {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data) as Department[];
  } catch (err) {
    console.error('Error loading departments from file:', err);
    return [];
  }
}

function saveToFile(departments: Department[]): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(departments, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving departments to file:', err);
  }
}

export const departmentStore = {
  findAll(): Department[] {
    return loadFromFile();
  },

  findById(id: string): Department | null {
    return loadFromFile().find(d => d.id === id) ?? null;
  },

  /** Create or update a department */
  save(dept: Department): Department {
    const departments = loadFromFile();
    const idx = departments.findIndex(d => d.id === dept.id);
    if (idx > -1) {
      departments[idx] = dept;
    } else {
      departments.push(dept);
    }
    saveToFile(departments);
    return dept;
  },

  /** Delete a department by ID. Returns true if deleted. */
  delete(id: string): boolean {
    const departments = loadFromFile();
    const filtered = departments.filter(d => d.id !== id);
    if (filtered.length === departments.length) return false;
    saveToFile(filtered);
    return true;
  },
};
