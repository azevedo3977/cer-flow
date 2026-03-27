import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const PDF_SCALE = 2;
const PDF_QUALITY = 0.92;
const IMG_WIDTH = 210;
const PAGE_HEIGHT = 297;

export async function generatePDFFromPages(
  container: HTMLElement,
  fileName: string
): Promise<void> {
  const pages = container.querySelectorAll('[data-page]');
  if (pages.length === 0) throw new Error('Aucune page trouvee');

  const pdf = new jsPDF('p', 'mm', 'a4');
  let isFirstPage = true;

  for (const pageElement of pages) {
    const canvas = await html2canvas(pageElement as HTMLElement, {
      scale: PDF_SCALE,
      useCORS: true,
      logging: false,
      allowTaint: true,
      backgroundColor: '#ffffff',
    });

    const imgHeight = (canvas.height * IMG_WIDTH) / canvas.width;
    const imgData = canvas.toDataURL('image/jpeg', PDF_QUALITY);

    if (!isFirstPage) {
      pdf.addPage();
    }

    pdf.addImage(imgData, 'JPEG', 0, 0, IMG_WIDTH, imgHeight);
    isFirstPage = false;
  }

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (isMobile) {
    const pdfBlob = pdf.output('blob');
    const blobUrl = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 100);
  } else {
    pdf.save(fileName);
  }
}

export const PAGE_STYLE: React.CSSProperties = {
  width: '210mm',
  height: '297mm',
  padding: '15mm 20mm',
  boxSizing: 'border-box',
  position: 'relative',
  overflow: 'hidden',
};

export const FOOTER_STYLE: React.CSSProperties = {
  position: 'absolute',
  bottom: '10mm',
  left: '20mm',
  right: '20mm',
  textAlign: 'center',
  fontSize: '8px',
  color: '#6b7280',
  borderTop: '1px solid #e5e7eb',
  paddingTop: '8px',
};

export function buildPDFFileName(
  prefix: string,
  clientName: string | undefined,
  dateStr: string
): string {
  const cleanName = (clientName || 'client')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9]/g, '');
  return `${prefix}_${cleanName}_${dateStr}.pdf`;
}

export function formatDateForFile(date: Date): string {
  return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getFullYear()).slice(-2)}`;
}

export async function generatePDFAsBase64(
  container: HTMLElement
): Promise<string> {
  const pages = container.querySelectorAll('[data-page]');
  if (pages.length === 0) throw new Error('Aucune page trouvee');

  const pdf = new jsPDF('p', 'mm', 'a4');
  let isFirstPage = true;

  for (const pageElement of pages) {
    const canvas = await html2canvas(pageElement as HTMLElement, {
      scale: PDF_SCALE,
      useCORS: true,
      logging: false,
      allowTaint: true,
      backgroundColor: '#ffffff',
    });

    const imgHeight = (canvas.height * IMG_WIDTH) / canvas.width;
    const imgData = canvas.toDataURL('image/jpeg', PDF_QUALITY);

    if (!isFirstPage) {
      pdf.addPage();
    }

    pdf.addImage(imgData, 'JPEG', 0, 0, IMG_WIDTH, imgHeight);
    isFirstPage = false;
  }

  const dataUri = pdf.output('datauristring');
  return dataUri.split(',')[1];
}
