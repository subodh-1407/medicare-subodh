export function labReportPdf(report) {
  const lines = ['MediCare Laboratory', 'Demonstration report', 'Report #' + report.id,
    'Patient: ' + report.patient, 'Test: ' + report.test, 'Booking date: ' + report.booking_date,
    'This sample document contains no clinical results.'];
  const escape = value => value.normalize('NFKD').replace(/[^\x20-\x7e]/g,'?').replace(/[\\()]/g,'\\$&');
  const stream = 'BT /F1 15 Tf 55 760 Td 28 TL ' + lines.map((line,i) =>
    (i?'T* ':'') + '(' + escape(line) + ') Tj').join('\n') + ' ET\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + 'endstream',
  ];
  let document = '%PDF-1.4\n';
  const offsets = objects.map((object,index)=>{
    const offset = Buffer.byteLength(document);
    document += (index+1) + ' 0 obj\n' + object + '\nendobj\n';
    return String(offset).padStart(10,'0') + ' 00000 n \n';
  });
  const xref = Buffer.byteLength(document);
  document += 'xref\n0 6\n0000000000 65535 f \n' + offsets.join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(document);
}

