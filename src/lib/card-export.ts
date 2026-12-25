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

export interface RenderCardExportOptions {
  /** 'status' = 1080x1920 (9:16 WhatsApp Status / Stories), 'card' = 1080x1350 */
  format?: 'status' | 'card';
  /** Optional short public URL displayed cleanly at the bottom */
  shareUrl?: string;
}

export async function renderCardToPngBlob(
  card: BoardCardItem,
  boardTitle: string,
  options?: RenderCardExportOptions
): Promise<Blob> {
  const isStatus = (options?.format ?? 'status') === 'status';
  const width = 1080;
  const height = isStatus ? 1920 : 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo para exportar la tarjeta.');
  }

  const meta = CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;

  // Festive gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, meta.canvasBg[0]);
  bgGrad.addColorStop(1, meta.canvasBg[1]);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft radial highlight behind card content
  ctx.save();
  const radial = ctx.createRadialGradient(
    width / 2,
    height * 0.45,
    40,
    width / 2,
    height * 0.45,
    width * 0.65
  );
  radial.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  radial.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Subtle decorative starlight dots
  ctx.save();
  const dotCount = isStatus ? 64 : 42;
  for (let i = 0; i < dotCount; i += 1) {
    const x = ((i * 257) % (width - 80)) + 40;
    const y = ((i * 389) % (height - 80)) + 40;
    const radius = (i % 3) + 1.3;
    ctx.globalAlpha = 0.14 + (i % 4) * 0.06;
    ctx.fillStyle = meta.canvasAccent;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Outer & inner festive frame
  const outerInset = isStatus ? 56 : 48;
  const innerInset = outerInset + 20;

  ctx.strokeStyle = meta.canvasBorder;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.strokeRect(
    outerInset,
    outerInset,
    width - outerInset * 2,
    height - outerInset * 2
  );

  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    innerInset,
    innerInset,
    width - innerInset * 2,
    height - innerInset * 2
  );
  ctx.globalAlpha = 1;

  const topOffset = isStatus ? 180 : 148;

  // Header badge
  ctx.fillStyle = meta.canvasAccent;
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦ TARJETA DE FIN DE AÑO · 2026 — 2027 ✦', width / 2, topOffset);

  // Board title
  ctx.fillStyle = meta.canvasText;
  ctx.globalAlpha = 0.86;
  ctx.font = '600 36px Georgia, serif';
  const titleLines = wrapCanvasText(ctx, boardTitle, width - 220).slice(0, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, topOffset + 74 + idx * 46);
  });
  ctx.globalAlpha = 1;

  // Divider
  const dividerY = topOffset + 158;
  ctx.strokeStyle = meta.canvasAccent;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 120, dividerY);
  ctx.lineTo(width / 2 + 120, dividerY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Decorative quotation mark
  ctx.fillStyle = meta.canvasAccent;
  ctx.globalAlpha = 0.35;
  ctx.font = '700 110px Georgia, serif';
  ctx.fillText('“', width / 2, dividerY + (isStatus ? 130 : 95));
  ctx.globalAlpha = 1;

  // Main message
  const message = card.message ?? 'Tarjeta sellada hasta Fin de Año';
  ctx.fillStyle = meta.canvasText;
  const fontSize = isStatus
    ? message.length > 260
      ? 42
      : message.length > 140
        ? 48
        : 56
    : message.length > 260
      ? 36
      : message.length > 140
        ? 42
        : 48;
  const lineHeight = Math.round(fontSize * 1.44);
  ctx.font = `400 ${fontSize}px Georgia, serif`;

  const maxLines = isStatus ? 15 : 12;
  const lines = wrapCanvasText(ctx, message, width - 200).slice(0, maxLines);
  const blockHeight = lines.length * lineHeight;
  const contentTop = dividerY + (isStatus ? 170 : 120);
  const contentBottom = height - (isStatus ? 360 : 250);
  const availableHeight = Math.max(200, contentBottom - contentTop);
  const startY =
    contentTop + Math.max(0, Math.round((availableHeight - blockHeight) / 2));

  lines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, startY + idx * lineHeight);
  });

  // Sender signature
  const signatureY = height - (isStatus ? 265 : 190);
  ctx.fillStyle = meta.canvasAccent;
  ctx.font = `600 ${isStatus ? 40 : 34}px Georgia, serif`;
  ctx.fillText(`— ${card.senderName}`, width / 2, signatureY);

  // Optional share URL pill in Status mode
  if (isStatus && options?.shareUrl) {
    const displayUrl = options.shareUrl.replace(/^https?:\/\//, '');
    ctx.fillStyle = meta.canvasText;
    ctx.globalAlpha = 0.72;
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(displayUrl, width / 2, height - 180);
    ctx.globalAlpha = 1;
  }

  // Footer credit
  ctx.fillStyle = meta.canvasText;
  ctx.globalAlpha = 0.55;
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Tarjetas de Fin de Año · Hecho por José Herrera',
    width / 2,
    height - (isStatus ? 115 : 108)
  );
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
