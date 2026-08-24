/**
 * Field Mapping System for Chemical Inventory Management System (CIMS)
 * Ensures consistency between:
 *  - Bulk Upload (Excel/CSV)
 *  - Chemical Registry (Admin)
 *  - Chemical Library (Master Reference Dataset)
 */

import { ChemicalItem, ChemicalState, ContainerType } from '../types';
import { inferChemicalState, inferContainerType } from './chemicalLogic';

/**
 * Canonical Field Mapping Dictionary as specified in CIMS specification
 */
export const fieldMapping: Record<string, string> = {
  // Chemical Name mappings
  name: 'chemical_name',
  chem_name: 'chemical_name',
  chemicalname: 'chemical_name',
  chemical_name: 'chemical_name',
  'chemical name': 'chemical_name',
  item_name: 'chemical_name',
  reagent_name: 'chemical_name',
  reagent: 'chemical_name',

  // CAS Number mappings
  cas: 'cas_number',
  cas_no: 'cas_number',
  'cas no': 'cas_number',
  'cas no.': 'cas_number',
  'cas number': 'cas_number',
  casno: 'cas_number',
  casnumber: 'cas_number',
  cas_number: 'cas_number',

  // Chemical Formula mappings
  formula: 'chemical_formula',
  chem_formula: 'chemical_formula',
  chemicalformula: 'chemical_formula',
  chemical_formula: 'chemical_formula',
  'chemical formula': 'chemical_formula',
  molecular_formula: 'chemical_formula',
  'molecular formula': 'chemical_formula',

  // Molecular Weight mappings
  mw: 'molecular_weight',
  mol_weight: 'molecular_weight',
  'mol weight': 'molecular_weight',
  'mol. weight': 'molecular_weight',
  molecularweight: 'molecular_weight',
  molecular_weight: 'molecular_weight',
  'molecular weight': 'molecular_weight',
  mol_wt: 'molecular_weight',

  // Physical State mappings
  state: 'physical_state',
  physicalstate: 'physical_state',
  physical_state: 'physical_state',
  'physical state': 'physical_state',
  chem_state: 'physical_state',
  form: 'physical_state',

  // Category & Subcategory
  category: 'category',
  cat: 'category',
  chemical_category: 'category',
  subcategory: 'subcategory',
  sub_category: 'subcategory',
  'sub category': 'subcategory',
  subcat: 'subcategory',

  // Hazard Class
  hazard: 'hazard_class',
  hazardclass: 'hazard_class',
  hazard_class: 'hazard_class',
  'hazard class': 'hazard_class',
  hazard_level: 'hazard_class',

  // Intended Use
  use: 'intended_use',
  intendeduse: 'intended_use',
  intended_use: 'intended_use',
  'intended use': 'intended_use',
  purpose: 'intended_use',
  application: 'intended_use',
  protocol: 'intended_use',

  // Inventory & Logistics attributes
  qty: 'quantity',
  quantity: 'quantity',
  initial_quantity: 'initial_quantity',
  unit: 'unit',
  units: 'unit',
  uom: 'unit',
  container: 'container_type',
  container_type: 'container_type',
  'container type': 'container_type',
  containertype: 'container_type',
  package_type: 'container_type',
  packaging: 'container_type',
  location: 'location',
  storage_location: 'location',
  'storage location': 'location',
  shelf: 'location',
  expiry: 'expiry_date',
  expirydate: 'expiry_date',
  expiry_date: 'expiry_date',
  'expiry date': 'expiry_date',
  reorder_level: 'reorder_level',
  'reorder level': 'reorder_level',
  reorder: 'reorder_level',
  minimum_threshold: 'minimum_threshold',
  'minimum threshold': 'minimum_threshold',
  threshold: 'minimum_threshold'
};

/**
 * Interface representing the standardized chemical entity schema
 */
export interface StandardizedChemicalSchema {
  chemical_name: string;
  cas_number: string;
  chemical_formula: string;
  molecular_weight: number | null;
  category: string;
  subcategory: string;
  physical_state: ChemicalState;
  hazard_class: string;
  intended_use: string;
  quantity?: number;
  initial_quantity?: number;
  unit?: string;
  container_type?: ContainerType;
  location?: string;
  expiry_date?: string;
  reorder_level?: number;
  minimum_threshold?: number;
}

/**
 * Resolves any raw key through the fieldMapping dictionary
 */
export function resolveStandardField(rawKey: string): string {
  const normalized = rawKey.trim().toLowerCase();
  if (fieldMapping[normalized]) {
    return fieldMapping[normalized];
  }
  // Try clean alphanumeric matching
  const alphanumeric = normalized.replace(/[^a-z0-9]/g, '');
  for (const [key, mappedStandard] of Object.entries(fieldMapping)) {
    if (key.replace(/[^a-z0-9]/g, '') === alphanumeric) {
      return mappedStandard;
    }
  }
  return rawKey;
}

/**
 * Normalizes physical state string into valid ChemicalState
 */
export function normalizePhysicalState(rawState: any, fallbackName?: string, fallbackUnit?: string): ChemicalState {
  if (typeof rawState === 'string') {
    const s = rawState.trim().toLowerCase();
    if (s.includes('liquid') || s.includes('solution') || s.includes('fluid')) return 'liquid';
    if (s.includes('gas') || s.includes('vapor')) return 'gas';
    if (s.includes('powder')) return 'powder';
    if (s.includes('solid') || s.includes('crystal') || s.includes('pellet')) return 'solid';
  }
  return inferChemicalState({ chemicalName: fallbackName, unit: fallbackUnit });
}

/**
 * Converts any raw object or Excel/CSV record into the standardized Chemical schema
 */
export function mapToStandardSchema(rawRecord: Record<string, any>): StandardizedChemicalSchema {
  const mapped: Record<string, any> = {};

  for (const [rawKey, rawValue] of Object.entries(rawRecord)) {
    if (rawValue === undefined || rawValue === null) continue;
    const stdField = resolveStandardField(rawKey);
    mapped[stdField] = typeof rawValue === 'string' ? rawValue.trim() : rawValue;
  }

  const chemName = String(mapped.chemical_name || mapped.name || '').trim();
  const rawMw = mapped.molecular_weight ?? mapped.mw;
  const numMw = rawMw !== undefined && rawMw !== '' && !isNaN(Number(rawMw)) ? Number(rawMw) : null;

  const state = normalizePhysicalState(mapped.physical_state || mapped.state, chemName, mapped.unit);
  const container = mapped.container_type || inferContainerType(state, mapped.unit);

  return {
    chemical_name: chemName,
    cas_number: String(mapped.cas_number || '').trim(),
    chemical_formula: String(mapped.chemical_formula || '').trim(),
    molecular_weight: numMw,
    category: String(mapped.category || 'General Reagents').trim(),
    subcategory: String(mapped.subcategory || '').trim(),
    physical_state: state,
    hazard_class: String(mapped.hazard_class || 'Safe').trim(),
    intended_use: String(mapped.intended_use || '').trim(),
    quantity: mapped.quantity !== undefined ? Number(mapped.quantity) : undefined,
    initial_quantity: mapped.initial_quantity !== undefined ? Number(mapped.initial_quantity) : undefined,
    unit: mapped.unit ? String(mapped.unit).trim() : (state === 'liquid' ? 'L' : state === 'gas' ? 'cylinders' : 'kg'),
    container_type: container,
    location: mapped.location ? String(mapped.location).trim() : 'Main Laboratory Store',
    expiry_date: mapped.expiry_date ? String(mapped.expiry_date).trim() : '2028-12-31',
    reorder_level: mapped.reorder_level !== undefined ? Number(mapped.reorder_level) : undefined,
    minimum_threshold: mapped.minimum_threshold !== undefined ? Number(mapped.minimum_threshold) : undefined
  };
}

/**
 * Converts a standardized schema object into a TypeScript ChemicalItem entity
 */
export function standardSchemaToChemicalItem(std: StandardizedChemicalSchema, id?: string): ChemicalItem {
  return {
    id: id || `chem-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    chemicalName: std.chemical_name,
    casNumber: std.cas_number || undefined,
    chemicalFormula: std.chemical_formula || undefined,
    molecularWeight: std.molecular_weight || undefined,
    category: std.category || 'General',
    subcategory: std.subcategory || undefined,
    state: std.physical_state,
    physicalState: std.physical_state,
    hazardClass: std.hazard_class || 'Safe',
    intendedUse: std.intended_use || undefined,
    containerType: std.container_type,
    quantity: std.quantity !== undefined ? std.quantity : 0,
    initialQuantity: std.initial_quantity !== undefined ? std.initial_quantity : (std.quantity || 0),
    unit: std.unit || 'L',
    location: std.location || 'Main Laboratory Store',
    expiryDate: std.expiry_date || '2028-12-31',
    reorder_level: std.reorder_level,
    minimumThreshold: std.minimum_threshold,
    updatedAt: new Date().toISOString()
  };
}
