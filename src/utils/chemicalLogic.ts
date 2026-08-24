import { ChemicalState, ContainerType, ExpiryStatus, ChemicalItem, CurrentStockItem } from '../types';

/**
 * Valid states, containers, and dynamic unit cascading
 */
export const VALID_STATES: ChemicalState[] = ['liquid', 'solid', 'powder', 'gas'];

export const STATE_CONTAINERS: Record<ChemicalState, ContainerType[]> = {
  liquid: ['Bottle'],
  solid: ['Package'],
  powder: ['Package'],
  gas: ['Cylinder']
};

export const CONTAINER_UNITS: Record<ContainerType, string[]> = {
  Bottle: ['ml', 'L'],
  Package: ['g', 'kg'],
  Cylinder: ['L', 'm³']
};

export function getContainersForState(state: ChemicalState | string): ContainerType[] {
  const normState = (state || 'liquid').toLowerCase() as ChemicalState;
  if (normState === 'liquid') return ['Bottle'];
  if (normState === 'solid' || normState === 'powder') return ['Package'];
  if (normState === 'gas') return ['Cylinder'];
  return ['Bottle', 'Package', 'Cylinder'];
}

export function getUnitsForContainer(container: ContainerType | string): string[] {
  const normCont = (container || 'Bottle').trim();
  if (normCont.toLowerCase().includes('bottle')) return ['ml', 'L'];
  if (normCont.toLowerCase().includes('package') || normCont.toLowerCase().includes('box') || normCont.toLowerCase().includes('bag')) return ['g', 'kg'];
  if (normCont.toLowerCase().includes('cylinder') || normCont.toLowerCase().includes('tank')) return ['L', 'm³'];
  return ['L', 'ml', 'g', 'kg', 'm³'];
}

export function inferContainerType(state?: string, unit?: string): ContainerType {
  const s = (state || '').toLowerCase();
  const u = (unit || '').toLowerCase();
  if (s === 'gas' || u === 'm3' || u === 'm³' || u === 'cylinder') return 'Cylinder';
  if (s === 'solid' || s === 'powder' || u === 'g' || u === 'kg' || u === 'mg') return 'Package';
  return 'Bottle';
}

/**
 * Infer or normalize chemical physical state
 */
export function inferChemicalState(item: { state?: string; unit?: string; containerType?: string; category?: string; chemicalName?: string }): ChemicalState {
  if (item.state) {
    const s = item.state.toLowerCase();
    if (s.includes('liquid') || s.includes('solution')) return 'liquid';
    if (s.includes('solid')) return 'solid';
    if (s.includes('powder')) return 'powder';
    if (s.includes('gas') || s.includes('vapor')) return 'gas';
  }

  if (item.containerType) {
    const c = item.containerType.toLowerCase();
    if (c.includes('cylinder') || c.includes('tank')) return 'gas';
    if (c.includes('package') || c.includes('box') || c.includes('bag')) return 'solid';
    if (c.includes('bottle') || c.includes('vial') || c.includes('drum')) return 'liquid';
  }

  const u = (item.unit || '').toLowerCase();
  if (['l', 'liter', 'liters', 'ml', 'milliliter', 'milliliters'].includes(u)) {
    return 'liquid';
  }
  if (['g', 'gram', 'grams', 'kg', 'kilogram', 'kilograms', 'mg'].includes(u)) {
    return 'solid';
  }
  if (['cylinder', 'cylinders', 'm3', 'm³', 'bar', 'psi', 'tank'].includes(u)) {
    return 'gas';
  }

  const name = (item.chemicalName || '').toLowerCase();
  if (name.includes('gas') || name.includes('nitrogen') || name.includes('argon') || name.includes('oxygen') || name.includes('helium') || name.includes('acetylene')) {
    return 'gas';
  }
  if (name.includes('acid') || name.includes('solvent') || name.includes('solution') || name.includes('alcohol') || name.includes('ether')) {
    return 'liquid';
  }

  return 'solid';
}

/**
 * Calculate Low Stock Threshold with Fallback Logic:
 * If reorder_level or minimumThreshold exists -> use it.
 * Else calculate threshold based on chemical state:
 * - Liquid -> 25% (0.25)
 * - Solid / Powder -> 20% (0.20)
 * - Gas -> 30% (0.30) (CRITICAL)
 */
export function getLowStockThreshold(item: {
  quantity: number;
  initialQuantity?: number;
  reorder_level?: number;
  minimumThreshold?: number;
  state?: ChemicalState;
  unit?: string;
  chemicalName?: string;
}): number {
  if (typeof item.reorder_level === 'number' && item.reorder_level > 0) {
    return item.reorder_level;
  }
  if (typeof item.minimumThreshold === 'number' && item.minimumThreshold > 0) {
    return item.minimumThreshold;
  }

  const state = item.state || inferChemicalState(item);
  const baseQty = item.initialQuantity && item.initialQuantity > 0 ? item.initialQuantity : Math.max(item.quantity, 10);

  switch (state) {
    case 'liquid':
      return Math.round(baseQty * 0.25 * 100) / 100;
    case 'solid':
    case 'powder':
      return Math.round(baseQty * 0.20 * 100) / 100;
    case 'gas':
      return Math.round(baseQty * 0.30 * 100) / 100;
    default:
      return Math.round(baseQty * 0.20 * 100) / 100;
  }
}

/**
 * Check if chemical is low stock
 */
export function isLowStock(item: {
  quantity: number;
  initialQuantity?: number;
  reorder_level?: number;
  minimumThreshold?: number;
  state?: ChemicalState;
  unit?: string;
  chemicalName?: string;
}): boolean {
  const threshold = getLowStockThreshold(item);
  return item.quantity <= threshold;
}

/**
 * Calculate Expiry Status based on difference in days:
 * - diffDays < 0 -> EXPIRED (Red)
 * - 0 <= diffDays <= 30 -> NEAR_EXPIRY (Orange / Red-Orange)
 * - 31 <= diffDays <= 90 -> EXPIRING_SOON (Yellow / Amber)
 * - diffDays > 90 -> SAFE (Green)
 */
export function getExpiryAnalysis(expiryDateStr?: string, referenceDate: Date = new Date()): {
  expiryStatus: ExpiryStatus;
  daysLeft: number;
  label: string;
  badgeClass: string;
  borderClass: string;
  bgClass: string;
  textClass: string;
} {
  if (!expiryDateStr) {
    return {
      expiryStatus: 'SAFE',
      daysLeft: 9999,
      label: 'SAFE',
      badgeClass: 'bg-[#DCEDC8] text-[#1B3012] border-[#aed581]',
      borderClass: 'border-[#aed581]',
      bgClass: 'bg-[#F1F8E9]',
      textClass: 'text-[#1B3012]'
    };
  }

  const expDate = new Date(expiryDateStr);
  const diffTime = expDate.getTime() - referenceDate.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      expiryStatus: 'EXPIRED',
      daysLeft: diffDays,
      label: `EXPIRED (${Math.abs(diffDays)}d ago)`,
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-300 font-bold',
      borderClass: 'border-rose-300',
      bgClass: 'bg-rose-50',
      textClass: 'text-rose-900'
    };
  }

  if (diffDays <= 30) {
    return {
      expiryStatus: 'NEAR_EXPIRY',
      daysLeft: diffDays,
      label: `NEAR EXPIRY (${diffDays}d)`,
      badgeClass: 'bg-orange-100 text-orange-800 border-orange-300 font-bold',
      borderClass: 'border-orange-300',
      bgClass: 'bg-orange-50',
      textClass: 'text-orange-900'
    };
  }

  if (diffDays <= 90) {
    return {
      expiryStatus: 'EXPIRING_SOON',
      daysLeft: diffDays,
      label: `EXPIRING SOON (${diffDays}d)`,
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300 font-semibold',
      borderClass: 'border-amber-200',
      bgClass: 'bg-amber-50',
      textClass: 'text-amber-900'
    };
  }

  return {
    expiryStatus: 'SAFE',
    daysLeft: diffDays,
    label: `SAFE (${diffDays}d)`,
    badgeClass: 'bg-[#DCEDC8] text-[#1B3012] border-[#aed581] font-medium',
    borderClass: 'border-[#aed581]',
    bgClass: 'bg-[#F1F8E9]',
    textClass: 'text-[#1B3012]'
  };
}

/**
 * Alphabetical sorting for chemicals across all views with localeCompare
 */
export function sortChemicalsByName<T extends { chemicalName: string }>(
  items: T[],
  direction: 'asc' | 'desc' = 'asc'
): T[] {
  return [...items].sort((a, b) => {
    const comparison = a.chemicalName.localeCompare(b.chemicalName, undefined, {
      sensitivity: 'base',
      numeric: true
    });
    return direction === 'asc' ? comparison : -comparison;
  });
}

/**
 * Auto Column Mapping & Header Normalization:
 * - lowercase
 * - remove spaces and punctuation
 * - match synonyms
 */
const COLUMN_SYNONYMS: Record<string, string[]> = {
  chemical_name: ['chemical_name', 'chemicalname', 'chemical', 'chem_name', 'name', 'item_name', 'itemname', 'reagent', 'reagent_name', 'የኬሚካል_ስም', 'ስም'],
  container_type: ['container_type', 'containertype', 'container', 'package_type', 'packagetype', 'packaging', 'vessel', 'የእቃ_ዓይነት'],
  state: ['state', 'physical_state', 'physicalstate', 'chem_state', 'chemical_state', 'form', 'ሁኔታ'],
  physical_state: ['physical_state', 'physicalstate', 'state', 'chem_state', 'chemical_state', 'form', 'ሁኔታ'],
  unit: ['unit', 'unit_of_measure', 'uom', 'measurement_unit', 'units', 'መለኪያ'],
  quantity: ['quantity', 'qty', 'amount', 'stock', 'initial_quantity', 'total_qty', 'count', 'መጠን'],
  expiry_date: ['expiry_date', 'expirydate', 'expiry', 'exp_date', 'expdate', 'expiration_date', 'expiration', 'የሚያበቃበት_ቀን'],
  location: ['location', 'shelf', 'cabinet', 'storage_location', 'storagelocation', 'room', 'rack', 'ቦታ'],
  category: ['category', 'cat', 'group', 'class', 'ምድብ'],
  reorder_level: ['reorder_level', 'reorderlevel', 'threshold', 'min_threshold', 'minimum_threshold', 'ወለል']
};

export function normalizeHeaderKey(rawKey: string): string {
  const clean = rawKey.toLowerCase().replace(/[^a-z0-9\u1200-\u137F]/g, '');

  // 1. Exact match against synonyms first
  for (const [targetCol, synonyms] of Object.entries(COLUMN_SYNONYMS)) {
    for (const syn of synonyms) {
      const synClean = syn.toLowerCase().replace(/[^a-z0-9\u1200-\u137F]/g, '');
      if (clean === synClean) {
        return targetCol === 'state' ? 'physical_state' : targetCol;
      }
    }
  }

  // 2. Exact word boundary / prefix match with safety
  for (const [targetCol, synonyms] of Object.entries(COLUMN_SYNONYMS)) {
    for (const syn of synonyms) {
      const synClean = syn.toLowerCase().replace(/[^a-z0-9\u1200-\u137F]/g, '');
      if (synClean.length >= 4 && clean.includes(synClean)) {
        return targetCol === 'state' ? 'physical_state' : targetCol;
      }
    }
  }

  return rawKey.trim().toLowerCase();
}

/**
 * Normalizes and validates a single row from an imported Excel/CSV file
 */
export function normalizeAndValidateBulkRow(
  rawRow: Record<string, any>,
  rowIndex: number
): {
  data: {
    chemical_name: string;
    state: ChemicalState;
    physical_state: ChemicalState;
    container_type: ContainerType;
    unit: string;
    quantity: number;
    expiry_date: string;
    location: string;
    category?: string;
    minimum_threshold?: number;
    reorder_level?: number;
  };
  errors: string[];
  warnings: string[];
} {
  const normalizedRaw: Record<string, any> = {};
  for (const [key, value] of Object.entries(rawRow)) {
    const normalizedKey = normalizeHeaderKey(key);
    normalizedRaw[normalizedKey] = value;
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. chemical_name
  const chemName = String(normalizedRaw.chemical_name || '').trim();
  if (!chemName) {
    errors.push(`Row ${rowIndex + 1}: Missing "chemical_name"`);
  }

  // 2. state (accepts liquid, solid, gas)
  let rawState = String(normalizedRaw.physical_state || normalizedRaw.state || '').trim().toLowerCase();
  let state: ChemicalState = 'liquid';
  if (rawState === 'liquid' || rawState === 'fluid' || rawState.includes('liquid') || rawState.includes('ፈሳሽ')) {
    state = 'liquid';
  } else if (rawState === 'solid' || rawState === 'crystal' || rawState === 'pellet' || rawState.includes('solid') || rawState.includes('ደረቅ')) {
    state = 'solid';
  } else if (rawState === 'gas' || rawState === 'vapor' || rawState.includes('gas') || rawState.includes('ጋዝ')) {
    state = 'gas';
  } else if (rawState === 'powder' || rawState.includes('powder') || rawState.includes('ዱቄት')) {
    state = 'solid';
  } else if (rawState) {
    errors.push(`Row ${rowIndex + 1}: Invalid state "${rawState}". Allowed: liquid, solid, gas.`);
  } else {
    // infer state from unit, container or chemical name
    state = inferChemicalState({
      unit: normalizedRaw.unit,
      chemicalName: chemName,
      containerType: normalizedRaw.container_type
    });
    warnings.push(`Row ${rowIndex + 1}: Auto-inferred state as "${state}".`);
  }

  // 3. container_type (Bottle, Package, Cylinder)
  let rawContainer = String(normalizedRaw.container_type || normalizedRaw.container || '').trim();
  let container: ContainerType = 'Bottle';
  if (rawContainer) {
    const cLower = rawContainer.toLowerCase();
    if (cLower.includes('bottle') || cLower.includes('ጠርሙስ') || cLower.includes('vial') || cLower.includes('flask')) {
      container = 'Bottle';
    } else if (cLower.includes('package') || cLower.includes('ፓኬጅ') || cLower.includes('box') || cLower.includes('bag') || cLower.includes('pack')) {
      container = 'Package';
    } else if (cLower.includes('cylinder') || cLower.includes('ሲሊንደር') || cLower.includes('tank') || cLower.includes('canister')) {
      container = 'Cylinder';
    } else {
      errors.push(`Row ${rowIndex + 1}: Invalid container_type "${rawContainer}". Allowed: Bottle, Package, Cylinder.`);
    }
  } else {
    // default container based on state
    container = inferContainerType(state);
    warnings.push(`Row ${rowIndex + 1}: Auto-assigned container "${container}" for ${state}.`);
  }

  // Validate state-container compatibility
  const allowedContainers = getContainersForState(state);
  if (!allowedContainers.includes(container)) {
    warnings.push(`Row ${rowIndex + 1}: Container "${container}" is unusual for state "${state}". Expected: ${allowedContainers.join(', ')}.`);
  }

  // 4. unit
  let rawUnit = String(normalizedRaw.unit || '').trim();
  let unit = rawUnit || (container === 'Bottle' ? 'L' : container === 'Package' ? 'kg' : 'L');
  const allowedUnits = getUnitsForContainer(container);
  
  // Normalize unit synonyms
  const uLower = unit.toLowerCase();
  if (['l', 'liter', 'liters', 'ሊትር'].includes(uLower)) unit = 'L';
  else if (['ml', 'milliliter', 'milliliters', 'ሚሊ'].includes(uLower)) unit = 'ml';
  else if (['kg', 'kilogram', 'kilograms', 'ኪሎ'].includes(uLower)) unit = 'kg';
  else if (['g', 'gram', 'grams', 'ግራም'].includes(uLower)) unit = 'g';
  else if (['m3', 'm³', 'cubic meter', 'ሜትር'].includes(uLower)) unit = 'm³';

  if (!allowedUnits.includes(unit)) {
    warnings.push(`Row ${rowIndex + 1}: Unit "${unit}" does not match container "${container}". Recommended: ${allowedUnits.join(', ')}.`);
  }

  // 5. quantity
  const rawQty = normalizedRaw.quantity;
  const quantity = Number(rawQty);
  if (isNaN(quantity) || quantity < 0) {
    errors.push(`Row ${rowIndex + 1}: Invalid quantity "${rawQty}". Must be a non-negative number.`);
  }

  // 6. expiry_date
  let expiryDate = String(normalizedRaw.expiry_date || '').trim();
  if (!expiryDate) {
    expiryDate = '2028-12-31';
    warnings.push(`Row ${rowIndex + 1}: Missing expiry_date, default set to 2028-12-31.`);
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    // Try to normalize date format like DD/MM/YYYY or MM/DD/YYYY
    const d = new Date(expiryDate);
    if (!isNaN(d.getTime())) {
      expiryDate = d.toISOString().split('T')[0];
    } else {
      errors.push(`Row ${rowIndex + 1}: Invalid expiry_date format "${expiryDate}". Expected YYYY-MM-DD.`);
    }
  }

  // 7. location
  const location = String(normalizedRaw.location || 'Main Storage Room').trim();

  // Category
  const category = String(normalizedRaw.category || (state === 'liquid' ? 'Solvents' : state === 'gas' ? 'Gases' : 'Reagents')).trim();

  // 8. Optional Manual Minimum Threshold / Reorder Level override
  const rawThreshold = normalizedRaw.minimum_threshold !== undefined && normalizedRaw.minimum_threshold !== ''
    ? normalizedRaw.minimum_threshold
    : normalizedRaw.reorder_level;
  const minimumThreshold = rawThreshold !== undefined && rawThreshold !== '' && !isNaN(Number(rawThreshold)) && Number(rawThreshold) > 0
    ? Number(rawThreshold)
    : undefined;

  return {
    data: {
      chemical_name: chemName,
      state,
      physical_state: state,
      container_type: container,
      unit,
      quantity: isNaN(quantity) ? 0 : quantity,
      expiry_date: expiryDate,
      location,
      category,
      minimum_threshold: minimumThreshold,
      reorder_level: minimumThreshold
    },
    errors,
    warnings
  };
}
