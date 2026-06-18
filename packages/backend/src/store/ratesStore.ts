import fs from 'fs';
import path from 'path';
import type { RateConfig } from '../services/pricingEngine';

const filePath = path.resolve(__dirname, '../data/rates.json');

function loadFromFile(): RateConfig {
  try {
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data) as RateConfig;
  } catch (err) {
    console.error('Error loading rates from file:', err);
    // Sensible defaults as fallback
    return {
      contractTierDiscounts: { federal: 0.18, state: 0.12, municipal: 0.07 },
      stateSurcharges: { CA: 0.095, TX: 0.0625, NY: 0.08 },
      bundleDiscount: 0.04,
      bundleCategoryThreshold: 3,
    };
  }
}

function saveToFile(config: RateConfig): void {
  try {
    fs.writeFileSync(filePath, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving rates to file:', err);
  }
}

export const ratesStore = {
  get(): RateConfig {
    return loadFromFile();
  },

  update(config: RateConfig): RateConfig {
    saveToFile(config);
    return config;
  },
};
