// Estimated environmental impact of upcycling one item instead of buying a new
// one (#52). Upcycling avoids making one new garment, so the saving is the
// footprint of producing that garment, plus its weight in textile waste kept
// out of landfill.
//
// Published per-garment figures disagree with each other and none cover every
// clothing type, so every type uses the same method: a per-kilogram factor for
// cotton textiles times a typical weight for that item. The results are rough
// estimates and must be labelled that way.

// Chapagain et al. (2006): 2,720 L of water for a 250 g cotton T-shirt.
export const WATER_LITRES_PER_KG = 2720 / 0.25;

// WRAP (2012): each kilogram of cotton saved at the manufacturing stage saves 26 kg CO2e.
export const CO2E_KG_PER_KG = 26;

// Typical weight in kilograms of a cotton item of each clothing type.
export const TYPICAL_WEIGHT_KG = {
  'T-shirt': 0.2,
  Top: 0.15,
  Pants: 0.6,
  Skirt: 0.3,
};

// How the note under the numbers names one item of each type.
const ITEM_NAMES = {
  'T-shirt': 'T-shirt',
  Top: 'top',
  Pants: 'pair of pants',
  Skirt: 'skirt',
};

export const IMPACT_SOURCES = [
  {
    label: 'Chapagain et al., “The water footprint of cotton consumption,” Ecological Economics (2006)',
    url: 'https://doi.org/10.1016/j.ecolecon.2005.11.027',
  },
  {
    label: 'WRAP Clothing Knowledge Hub, “Metrics” (2012 data)',
    url: 'https://ckh.wrap.org.uk/clothingKnowledgeHub/detail/131',
  },
];

/**
 * @returns {{ waterLitres: number, co2Kg: number, wasteKg: number, weightKg: number, itemName: string } | null}
 *   null for anything that isn't one of the supported clothing types.
 */
export function estimateImpact(clothingType) {
  const weightKg = TYPICAL_WEIGHT_KG[clothingType];
  if (!weightKg) return null;
  return {
    // Rounded so the numbers don't look more precise than they are.
    waterLitres: Math.round((weightKg * WATER_LITRES_PER_KG) / 10) * 10,
    co2Kg: Math.round(weightKg * CO2E_KG_PER_KG * 10) / 10,
    wasteKg: weightKg,
    weightKg,
    itemName: ITEM_NAMES[clothingType],
  };
}

/**
 * #61: total estimated impact of several upcycled items, one clothing type per
 * item. Unsupported types are skipped.
 * @returns {{ waterLitres: number, co2Kg: number, wasteKg: number }}
 */
export function sumImpact(clothingTypes) {
  const totals = clothingTypes.reduce((sum, clothingType) => {
    const impact = estimateImpact(clothingType);
    if (!impact) return sum;
    return {
      waterLitres: sum.waterLitres + impact.waterLitres,
      co2Kg: sum.co2Kg + impact.co2Kg,
      wasteKg: sum.wasteKg + impact.wasteKg,
    };
  }, { waterLitres: 0, co2Kg: 0, wasteKg: 0 });
  // Adding decimals can leave float noise (0.15 + 0.2 = 0.35000000000000003).
  return {
    waterLitres: totals.waterLitres,
    co2Kg: Math.round(totals.co2Kg * 10) / 10,
    wasteKg: Math.round(totals.wasteKg * 100) / 100,
  };
}
