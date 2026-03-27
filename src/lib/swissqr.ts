import QRCode from 'qrcode';

interface SwissQRData {
  amount: string;
  currency: string;
  debtorName: string;
  debtorAddress: string;
  debtorPostalCode: string;
  debtorCity: string;
  reference: string;
}

export async function generateSwissQRCode(data: SwissQRData): Promise<string> {
  const qrContent = [
    'SPC',
    '0200',
    '1',
    'CH6080808006921583501',
    'S',
    'Certec Service Sarl',
    'Route du moulin 73',
    '',
    '3977',
    'Granges',
    'CH',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    data.amount,
    data.currency,
    'S',
    data.debtorName,
    data.debtorAddress,
    '',
    data.debtorPostalCode,
    data.debtorCity,
    'CH',
    'NON',
    '',
    data.reference,
    'EPD',
  ].join('\r\n');

  try {
    const qrCodeDataUrl = await QRCode.toDataURL(qrContent, {
      errorCorrectionLevel: 'M',
      type: 'image/png',
      width: 200,
      margin: 0,
    });
    return qrCodeDataUrl;
  } catch (err) {
    console.error('Error generating QR code:', err);
    return '';
  }
}
