/**
 * Server-Side Field Mapping System for Chemical Inventory Management System (CIMS)
 * Ensures consistency between Bulk Upload, Chemical Registry, and Chemical Library.
 */

import type { ChemicalItem, ChemicalState, ContainerType } from '../models/types.ts';

export const fieldMapping: Record<string, string> = {
  name: 'chemical_name',
  chem_name: 'chemical_name',
  chemicalname: 'chemical_name',
  chemical_name: 'chemical_name',
  'chemical name': 'chemical_name',
  item_name: 'chemical_name',
  reagent_name: 'chemical_name',

  cas: 'cas_number',
  cas_no: 'cas_number',
  'cas no': 'cas_number',
  'cas number': 'cas_number',
  casno: 'cas_number',
  casnumber: 'cas_number',
  cas_number: 'cas_number',

  formula: 'chemical_formula',
  chem_formula: 'chemical_formula',
  chemicalformula: 'chemical_formula',
  chemical_formula: 'chemical_formula',
  'chemical formula': 'chemical_formula',
  molecular_formula: 'chemical_formula',

  mw: 'molecular_weight',
  mol_weight: 'molecular_weight',
  'mol weight': 'molecular_weight',
  molecularweight: 'molecular_weight',
  molecular_weight: 'molecular_weight',
  'molecular weight': 'molecular_weight',
  mol_wt: 'molecular_weight',

  state: 'physical_state',
  physicalstate: 'physical_state',
  physical_state: 'physical_state',
  'physical state': 'physical_state',
  chem_state: 'physical_state',
  form: 'physical_state',

  category: 'category',
  chemical_category: 'category',
  subcategory: 'subcategory',
  sub_category: 'subcategory',
  'sub category': 'subcategory',

  hazard: 'hazard_class',
  hazardclass: 'hazard_class',
  hazard_class: 'hazard_class',
  'hazard class': 'hazard_class',

  use: 'intended_use',
  intendeduse: 'intended_use',
  intended_use: 'intended_use',
  'intended use': 'intended_use',
  purpose: 'intended_use',

  qty: 'quantity',
  quantity: 'quantity',
  initial_quantity: 'initial_quantity',
  unit: 'unit',
  units: 'unit',
  container: 'container_type',
  container_type: 'container_type',
  'container type': 'container_type',
  containertype: 'container_type',
  package_type: 'container_type',
  packaging: 'container_type',
  location: 'location',
  expiry: 'expiry_date',
  expirydate: 'expiry_date',
  expiry_date: 'expiry_date',
  reorder_level: 'reorder_level',
  minimum_threshold: 'minimum_threshold'
};

export function resolveServerField(rawKey: string): string {
  const normalized = rawKey.trim().toLowerCase();
  if (fieldMapping[normalized]) return fieldMapping[normalized];
  const alphanumeric = normalized.replace(/[^a-z0-9]/g, '');
  for (const [key, mappedStandard] of Object.entries(fieldMapping)) {
    if (key.replace(/[^a-z0-9]/g, '') === alphanumeric) {
      return mappedStandard;
    }
  }
  return rawKey;
}

export function mapServerRecord(rawRecord: Record<string, any>): {
  chemical_name: string;
  cas_number?: string;
  chemical_formula?: string;
  molecular_weight?: number;
  category: string;
  subcategory?: string;
  physical_state: ChemicalState;
  state?: ChemicalState;
  hazard_class: string;
  intended_use?: string;
  container_type?: ContainerType | string;
  quantity: number;
  initial_quantity?: number;
  unit: string;
  location: string;
  expiry_date: string;
  reorder_level?: number;
  minimum_threshold?: number;
} {
  const mapped: Record<string, any> = {};
  for (const [rawKey, rawVal] of Object.entries(rawRecord)) {
    if (rawVal === undefined || rawVal === null) continue;
    const stdField = resolveServerField(rawKey);
    mapped[stdField] = typeof rawVal === 'string' ? rawVal.trim() : rawVal;
  }

  const chemName = String(mapped.chemical_name || mapped.name || '').trim();
  const rawMw = mapped.molecular_weight ?? mapped.mw;
  const numMw = rawMw !== undefined && rawMw !== '' && !isNaN(Number(rawMw)) ? Number(rawMw) : undefined;

  let state: ChemicalState = 'liquid';
  const rawState = String(mapped.physical_state || mapped.state || '').toLowerCase();
  if (rawState.includes('gas')) state = 'gas';
  else if (rawState.includes('solid')) state = 'solid';
  else if (rawState.includes('powder')) state = 'solid';
  else if (rawState.includes('liquid')) state = 'liquid';
  else {
    const u = String(mapped.unit || '').toLowerCase();
    if (['g', 'kg', 'mg'].includes(u)) state = 'solid';
    else if (['cylinder', 'cylinders', 'm3', 'm³'].includes(u)) state = 'gas';
  }

  // Container type normalization
  let containerType: ContainerType | string = mapped.container_type || mapped.containerType || mapped.container;
  if (containerType) {
    const cLower = String(containerType).toLowerCase();
    if (cLower.includes('bottle') || cLower.includes('vial') || cLower.includes('flask')) {
      containerType = 'Bottle';
    } else if (cLower.includes('package') || cLower.includes('box') || cLower.includes('bag') || cLower.includes('pack')) {
      containerType = 'Package';
    } else if (cLower.includes('cylinder') || cLower.includes('tank') || cLower.includes('canister')) {
      containerType = 'Cylinder';
    }
  } else {
    containerType = state === 'liquid' ? 'Bottle' : state === 'gas' ? 'Cylinder' : 'Package';
  }

  return {
    chemical_name: chemName,
    cas_number: mapped.cas_number ? String(mapped.cas_number).trim() : undefined,
    chemical_formula: mapped.chemical_formula ? String(mapped.chemical_formula).trim() : undefined,
    molecular_weight: numMw,
    category: mapped.category ? String(mapped.category).trim() : 'General Reagents',
    subcategory: mapped.subcategory ? String(mapped.subcategory).trim() : undefined,
    physical_state: state,
    state: state,
    hazard_class: mapped.hazard_class ? String(mapped.hazard_class).trim() : 'Safe',
    intended_use: mapped.intended_use ? String(mapped.intended_use).trim() : undefined,
    container_type: containerType,
    quantity: mapped.quantity !== undefined ? Number(mapped.quantity) : 0,
    initial_quantity: mapped.initial_quantity !== undefined ? Number(mapped.initial_quantity) : (mapped.quantity !== undefined ? Number(mapped.quantity) : 0),
    unit: mapped.unit ? String(mapped.unit).trim() : (state === 'liquid' ? 'L' : state === 'gas' ? 'cylinders' : 'kg'),
    location: mapped.location ? String(mapped.location).trim() : 'Main Chemical Store',
    expiry_date: mapped.expiry_date ? String(mapped.expiry_date).trim() : '2028-12-31',
    reorder_level: mapped.reorder_level !== undefined ? Number(mapped.reorder_level) : undefined,
    minimum_threshold: mapped.minimum_threshold !== undefined ? Number(mapped.minimum_threshold) : undefined
  };
}
