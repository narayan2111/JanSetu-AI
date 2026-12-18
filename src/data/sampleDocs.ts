export interface SampleDocDefinition {
  id: string;
  fileName: string;
  title: string;
  subtitle: string;
  accentColor: string;
  lines: string[];
}

export const SAMPLE_DOCUMENTS: SampleDocDefinition[] = [
  {
    id: 'sample-bpl-ration',
    fileName: 'sample_bpl_ration_card_up.png',
    title: 'GOVERNMENT OF UTTAR PRADESH — BPL RATION CARD',
    subtitle: 'Department of Food & Civil Supplies | Card No: UP-BPL-409281',
    accentColor: '#C2410C',
    lines: [
      'Head of Family: Ramesh Kumar Verma (Male, Age: 42)',
      'Card Category: BPL (Below Poverty Line)',
      'District: Barabanki, Uttar Pradesh (Rural)',
      'Occupation: Small Farmer (1.5 Acres Land)',
      'Declared Annual Family Income: Rs. 72,000 / year',
      'Aadhaar Seeded: YES   |   Jan Dhan Bank A/C: Active',
    ],
  },
  {
    id: 'sample-student-income',
    fileName: 'sample_student_income_certificate_tn.png',
    title: 'GOVERNMENT OF TAMIL NADU — INCOME CERTIFICATE',
    subtitle: 'Revenue Department | Certificate No: TN-INC-2026-88412',
    accentColor: '#0F766E',
    lines: [
      'Applicant Name: Ananya Murugan (Female, Age: 19)',
      'Course / Status: College Student (B.Sc. Computer Science)',
      'District: Madurai, Tamil Nadu',
      'Father Occupation: Daily Wage Worker',
      'Total Annual Family Income: Rs. 1,10,000 / year',
      'Aadhaar Linked: YES   |   Purpose: Post-Matric Scholarship',
    ],
  },
  {
    id: 'sample-farmer-land',
    fileName: 'sample_farmer_land_7_12_mh.png',
    title: 'GOVERNMENT OF MAHARASHTRA — 7/12 LAND EXTRACT',
    subtitle: 'Revenue & Forest Dept | Khata No: MH-SAT-31904',
    accentColor: '#1D4ED8',
    lines: [
      'Landholder Name: Sunita Patil (Female, Age: 36)',
      'Village / District: Satara, Maharashtra (Rural)',
      'Agricultural Holding: 1.80 Acres (Kharif & Rabi Crop)',
      'Ration Card Status: PHH (Priority Household)',
      'Annual Farm Income: Rs. 95,000 / year',
      'Aadhaar & Bank DBT Linked: Verified',
    ],
  },
];

export function renderSampleDocumentToPng(doc: SampleDocDefinition): {
  base64Data: string;
  mimeType: string;
  previewUrl: string;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return { base64Data: '', mimeType: 'image/png', previewUrl: '' };
  }

  // Paper background
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Border
  ctx.strokeStyle = doc.accentColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Header band
  ctx.fillStyle = doc.accentColor;
  ctx.fillRect(18, 18, canvas.width - 36, 92);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(doc.title, 44, 62);
  ctx.font = '16px sans-serif';
  ctx.fillText(doc.subtitle, 44, 92);

  // Document body lines
  ctx.fillStyle = '#1E293B';
  ctx.font = '600 22px sans-serif';
  doc.lines.forEach((line, idx) => {
    ctx.fillText(line, 48, 175 + idx * 52);
  });

  // Official Stamp badge
  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(770, 420, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#15803D';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('VERIFIED', 734, 416);
  ctx.font = '13px sans-serif';
  ctx.fillText('SAMPLE DOC', 725, 438);

  const dataUrl = canvas.toDataURL('image/png');
  const base64Data = dataUrl.split(',')[1] || '';

  return {
    base64Data,
    mimeType: 'image/png',
    previewUrl: dataUrl,
  };
}
