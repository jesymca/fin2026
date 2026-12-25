import { CARD_STYLE_META } from './constants';
import type { BoardCardItem } from './types';

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push('');
      continue;
    }

    const words = paragraph.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
        current = '';
      }

      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
        continue;
      }

      let chunk = '';
      for (const char of word) {
        const nextChunk = chunk + char;
        if (ctx.measureText(nextChunk).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = char;
        } else {
          chunk = nextChunk;
        }
      }
      current = chunk;
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines;
}

export async function renderCardToPngBlob(
  card: BoardCardItem,
  boardTitle: string
): Promise<Blob> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo para exportar la tarjeta.');
  }

  const meta = CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;

  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, meta.canvasBg[0]);
  bgGrad.addColorStop(1, meta.canvasBg[1]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative starlight dots
  ctx.save();
  for (let i = 0; i < 42; i += 1) {
    const x = ((i * 257) % (width - 80)) + 40;
    const y = ((i * 389) % (height - 80)) + 40;
    const radius = (i % 3) + 1.2;
    ctx.globalAlpha = 0.14 + (i % 4) * 0.06;
    ctx.fillStyle = meta.canvasAccent;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Outer & inner festive frame
  ctx.strokeStyle = meta.canvasBorder;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(68, 68, width - 136, height - 136);
  ctx.globalAlpha = 1;

  // Header badge
  ctx.fillStyle = meta.canvasAccent;
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ TARJETA DE FIN DE AÑO · 2026 — 2027 ✦', width / 2, 148);

  // Board title
  ctx.fillStyle = meta.canvasText;
  ctx.globalAlpha = 0.82;
  ctx.font = '600 32px Georgia, serif';
  const titleLines = wrapCanvasText(ctx, boardTitle, width - 220).slice(0, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, 214 + idx * 42);
  });
  ctx.globalAlpha = 1;

  // Divider
  ctx.strokeStyle = meta.canvasAccent;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 110, 290);
  ctx.lineTo(width / 2 + 110, 290);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Main message
  const message = card.message ?? 'Tarjeta sellada hasta Fin de Año';
  ctx.fillStyle = meta.canvasText;
  const fontSize = message.length > 260 ? 36 : message.length > 140 ? 42 : 48;
  const lineHeight = Math.round(fontSize * 1.42);
  ctx.font = `400 ${fontSize}px Georgia, serif`;

  const lines = wrapCanvasText(ctx, message, width - 200).slice(0, 12);
  const blockHeight = lines.length * lineHeight;
  const startY = Math.max(380, Math.round((height - 240 - blockHeight) / 2) + 170);

  lines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * lineHeight);
  });

  // Sender signature
  ctx.fillStyle = meta.canvasAccent;
  ctx.font = '600 34px Georgia, serif';
  ctx.fillText(`— ${card.senderName}`, width / 2, height - 190);

  // Footer credit
  ctx.fillStyle = meta.canvasText;
  ctx.globalAlpha = 0.55;
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('Hecho con cariño en Tarjetas de Fin de Año · José Herrera', width / 2, height - 108);
  ctx.globalAlpha = 1;

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('No se pudo generar la imagen PNG.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}
