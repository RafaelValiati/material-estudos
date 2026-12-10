import type { SummaryImage } from './types';
import { id } from './sample';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_FILE_MB = 12;
export const MAX_PAGES = 40;

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

/** Só imagens grandes são redimensionadas. Imagens pequenas mantêm a qualidade original. */
async function optimizedDataUrl(file: File): Promise<string> {
  if (file.size <= 3 * 1024 * 1024) return readDataUrl(file);
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('O navegador não conseguiu processar a imagem.');
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const converted = canvas.toDataURL('image/webp', 0.93);
      return converted.startsWith('data:image/webp') ? converted : await readDataUrl(file);
    } finally { bitmap.close(); }
  } catch { return readDataUrl(file); }
}

export async function imagesFromFiles(files: FileList | File[]): Promise<SummaryImage[]> {
  const selected = Array.from(files);
  for (const file of selected) {
    if (!ACCEPTED.includes(file.type)) throw new Error(`Formato inválido: ${file.name}. Use PNG, JPG ou WebP.`);
    if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`${file.name} é maior que ${MAX_FILE_MB} MB.`);
  }
  const images: SummaryImage[] = [];
  for (const file of selected) {
    images.push({ id: id(), filename: file.name, dataUrl: await optimizedDataUrl(file), size: file.size });
  }
  return images;
}
