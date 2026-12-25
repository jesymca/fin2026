import fs from 'node:fs';
import path from 'node:path';

let cachedDataUri: string | null | undefined;

export function getNewYearBackdropDataUri(): string | null {
  if (cachedDataUri !== undefined) {
    return cachedDataUri;
  }

  try {
    const filePath = path.join(
      process.cwd(),
      'public',
      'images',
      'new-year-backdrop.jpg'
    );
    const buffer = fs.readFileSync(filePath);
    cachedDataUri = `data:image/jpeg;base64,${buffer.toString('base64')}`;
  } catch {
    cachedDataUri = null;
  }

  return cachedDataUri;
}

export function sanitizeOgText(text: string, fallback: string): string {
  const cleaned = text
    .replace(/[^\p{L}\p{N}\p{P}\p{Z}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || fallback;
}
