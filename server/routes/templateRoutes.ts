import { Router, Response } from 'express';

const router = Router();

// GET /api/templates/users
router.get('/users', (req, res: Response) => {
  const sampleData = [
    { full_name: 'Dr. Jane Smith', email: 'jsmith@govlab.chem.gov', role: 'Researcher' },
    { full_name: 'Marcus Vance', email: 'mvance@govlab.chem.gov', role: 'Storekeeper' },
    { full_name: 'Dr. Sarah Connor', email: 'sconnor@govlab.chem.gov', role: 'Researcher' }
  ];
  res.json({
    columns: ['full_name', 'email', 'role'],
    sampleData,
    csv: `full_name,email,role\n"Dr. Jane Smith","jsmith@govlab.chem.gov","Researcher"\n"Marcus Vance","mvance@govlab.chem.gov","Storekeeper"\n"Dr. Sarah Connor","sconnor@govlab.chem.gov","Researcher"`
  });
});

// GET /api/templates/library
router.get('/library', (req, res: Response) => {
  const sampleData = [
    { chemical_name: 'Nitric Acid 68%', category: 'Acids', quantity: 20, unit: 'L', location: 'Acid Cabinet 2', expiry_date: '2027-11-30' },
    { chemical_name: 'Potassium Hydroxide', category: 'Bases', quantity: 15, unit: 'kg', location: 'Base Storage 1', expiry_date: '2028-05-15' },
    { chemical_name: 'Isopropanol 99%', category: 'Solvents', quantity: 50, unit: 'L', location: 'Flammables Room', expiry_date: '2027-08-20' }
  ];
  res.json({
    columns: ['chemical_name', 'category', 'quantity', 'unit', 'location', 'expiry_date'],
    sampleData,
    csv: `chemical_name,category,quantity,unit,location,expiry_date\n"Nitric Acid 68%","Acids",20,"L","Acid Cabinet 2","2027-11-30"\n"Potassium Hydroxide","Bases",15,"kg","Base Storage 1","2028-05-15"\n"Isopropanol 99%","Solvents",50,"L","Flammables Room","2027-08-20"`
  });
});

// GET /api/templates/stock
router.get('/stock', (req, res: Response) => {
  const sampleData = [
    { chemical_name: 'Hydrochloric Acid 37% (HCl)', quantity: 45, unit: 'L', location: 'Acid Cabinet 1A', expiry_date: '2027-04-15' },
    { chemical_name: 'Sodium Hydroxide Pellets (NaOH)', quantity: 30, unit: 'kg', location: 'Base Storage Cabinet 2B', expiry_date: '2028-09-20' },
    { chemical_name: 'Acetone Technical Grade', quantity: 50, unit: 'L', location: 'Flammables Storage Room 4', expiry_date: '2027-06-30' }
  ];
  res.json({
    columns: ['chemical_name', 'quantity', 'unit', 'location', 'expiry_date'],
    sampleData,
    csv: `chemical_name,quantity,unit,location,expiry_date\n"Hydrochloric Acid 37% (HCl)",45,"L","Acid Cabinet 1A","2027-04-15"\n"Sodium Hydroxide Pellets (NaOH)",30,"kg","Base Storage Cabinet 2B","2028-09-20"\n"Acetone Technical Grade",50,"L","Flammables Storage Room 4","2027-06-30"`
  });
});

export default router;
