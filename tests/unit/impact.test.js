// Environmental impact estimates on Tutorial Details (#52).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CO2E_KG_PER_KG, IMPACT_SOURCES, TYPICAL_WEIGHT_KG, WATER_LITRES_PER_KG, estimateImpact, sumImpact,
} from '../../src/lib/impact.js';
import { CLOTHING_TYPES } from '../../src/lib/constants.js';

describe('estimateImpact', () => {
  it('#52 has an estimate for every supported clothing type', () => {
    CLOTHING_TYPES.forEach((clothingType) => {
      const impact = estimateImpact(clothingType);
      assert.ok(impact, `no estimate for ${clothingType}`);
      assert.ok(impact.waterLitres > 0 && impact.co2Kg > 0 && impact.wasteKg > 0);
      assert.ok(impact.itemName);
    });
  });

  it('#52 uses the per-kilogram factors times the typical weight', () => {
    assert.deepEqual(estimateImpact('T-shirt'), {
      waterLitres: 2180, co2Kg: 5.2, wasteKg: 0.2, weightKg: 0.2, itemName: 'T-shirt',
    });
    assert.deepEqual(estimateImpact('Pants'), {
      waterLitres: 6530, co2Kg: 15.6, wasteKg: 0.6, weightKg: 0.6, itemName: 'pair of pants',
    });
    assert.equal(estimateImpact('Top').waterLitres, 1630);
    assert.equal(estimateImpact('Skirt').co2Kg, 7.8);
  });

  it('#52 the factors match the cited sources', () => {
    // Chapagain et al. 2006: 2,720 L for a 250 g T-shirt. WRAP 2012: 26 kg CO2e per kg.
    assert.equal(WATER_LITRES_PER_KG, 10880);
    assert.equal(CO2E_KG_PER_KG, 26);
    assert.deepEqual(Object.keys(TYPICAL_WEIGHT_KG).sort(), [...CLOTHING_TYPES].sort());
  });

  it('#52 heavier items save more', () => {
    assert.ok(estimateImpact('Pants').waterLitres > estimateImpact('T-shirt').waterLitres);
    assert.ok(estimateImpact('Pants').co2Kg > estimateImpact('Top').co2Kg);
  });

  it('#52 returns null for an unsupported or missing type', () => {
    assert.equal(estimateImpact('Jacket'), null);
    assert.equal(estimateImpact(null), null);
  });

  it('#52 every source has a label and an https link', () => {
    IMPACT_SOURCES.forEach((source) => {
      assert.ok(source.label);
      assert.match(source.url, /^https:\/\//);
    });
  });
});

describe('sumImpact', () => {
  it('#61 adds up the estimates for each completed item', () => {
    assert.deepEqual(sumImpact(['T-shirt', 'Pants']), { waterLitres: 8710, co2Kg: 20.8, wasteKg: 0.8 });
  });

  it('#61 counts the same type once per item', () => {
    assert.deepEqual(sumImpact(['Top', 'Top']), { waterLitres: 3260, co2Kg: 7.8, wasteKg: 0.3 });
  });

  it('#61 rounds away float noise', () => {
    assert.equal(sumImpact(['Top', 'T-shirt']).wasteKg, 0.35);
  });

  it('#61 is zero with nothing completed and skips unsupported types', () => {
    assert.deepEqual(sumImpact([]), { waterLitres: 0, co2Kg: 0, wasteKg: 0 });
    assert.deepEqual(sumImpact(['Jacket', 'Skirt']), sumImpact(['Skirt']));
  });
});
