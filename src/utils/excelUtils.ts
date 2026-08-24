import * as XLSX from 'xlsx';

export function exportToExcel<T extends Record<string, any>>(
  fileName: string,
  data: T[],
  sheetName: string = 'Sheet1'
) {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

export function exportToCSV(fileName: string, csvString: string) {
  const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${fileName}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function parseExcelOrCSVFile(file: File): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonResult = XLSX.utils.sheet_to_json(worksheet, { defval: '' });
        resolve(jsonResult);
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (error) => reject(error);

    if (file.name.endsWith('.csv')) {
      reader.readAsText(file);
    } else {
      reader.readAsBinaryString(file);
    }
  });
}

export function downloadSampleTemplate(type: 'users' | 'library' | 'stock') {
  let fileName = 'Template';
  let data: Record<string, any>[] = [];

  if (type === 'users') {
    fileName = 'CIMS_User_Upload_Template';
    data = [
      { full_name: 'Dr. Jane Smith', email: 'jsmith@govlab.chem.gov', role: 'Researcher' },
      { full_name: 'Marcus Vance', email: 'mvance@govlab.chem.gov', role: 'Storekeeper' },
      { full_name: 'Dr. Sarah Connor', email: 'sconnor@govlab.chem.gov', role: 'Researcher' }
    ];
  } else if (type === 'library') {
    fileName = 'CIMS_Chemical_Registry_Template';
    data = [
      {
        chemical_name: 'Hydrochloric Acid 37%',
        cas_number: '7647-01-0',
        chemical_formula: 'HCl',
        molecular_weight: 36.46,
        category: 'Acids',
        subcategory: 'Mineral Acids',
        physical_state: 'liquid',
        hazard_class: 'Corrosive',
        intended_use: 'Acid-base neutralization and titrations'
      },
      {
        chemical_name: 'Sodium Hydroxide Pellets',
        cas_number: '1310-73-2',
        chemical_formula: 'NaOH',
        molecular_weight: 40.00,
        category: 'Bases',
        subcategory: 'Alkali Hydroxides',
        physical_state: 'solid',
        hazard_class: 'Corrosive',
        intended_use: 'Standard base preparation and buffer synthesis'
      },
      {
        chemical_name: 'Ethanol Absolute 99.8%',
        cas_number: '64-17-5',
        chemical_formula: 'C2H5OH',
        molecular_weight: 46.07,
        category: 'Solvents',
        subcategory: 'Alcohols',
        physical_state: 'liquid',
        hazard_class: 'Flammable',
        intended_use: 'Spectroscopy solvent and cleaning protocol'
      },
      {
        chemical_name: 'Nitrogen Gas Ultra-High Purity',
        cas_number: '7727-37-9',
        chemical_formula: 'N2',
        molecular_weight: 28.01,
        category: 'Gases',
        subcategory: 'Inert Gases',
        physical_state: 'gas',
        hazard_class: 'Compressed Gas',
        intended_use: 'Inert atmosphere shielding and carrier gas'
      }
    ];
  } else if (type === 'stock') {
    // Structured Chemical Bulk Template per requirement
    fileName = 'CIMS_Current_Stock_Template';
    data = [
      {
        chemical_name: 'Hydrochloric Acid 37% (HCl)',
        state: 'liquid',
        container_type: 'Bottle',
        unit: 'L',
        quantity: 25,
        expiry_date: '2027-08-30',
        location: 'Acid Cabinet 1A'
      },
      {
        chemical_name: 'Sodium Hydroxide Pellets (NaOH)',
        state: 'solid',
        container_type: 'Package',
        unit: 'kg',
        quantity: 15,
        expiry_date: '2028-11-15',
        location: 'Base Storage Cabinet 2B'
      },
      {
        chemical_name: 'Nitrogen Gas Ultra-High Purity',
        state: 'gas',
        container_type: 'Cylinder',
        unit: 'L',
        quantity: 50,
        expiry_date: '2029-05-01',
        location: 'Gas Cylinder Bay 3'
      },
      {
        chemical_name: 'Ethanol Absolute 99.8%',
        state: 'liquid',
        container_type: 'Bottle',
        unit: 'ml',
        quantity: 5000,
        expiry_date: '2027-12-31',
        location: 'Flammables Storage Room'
      }
    ];
  }

  exportToExcel(fileName, data, 'Template');
}
