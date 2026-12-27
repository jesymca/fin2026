import { ANONYMOUS_SENDER_LABEL, CARD_STYLE_META } from './constants';
import type { BoardCardItem, BoardTheme, CardMessageSegment } from './types';

export const CANONICAL_APP_URL = 'https://fin2026-2027.vercel.app/';

let cachedBackdropPromise: Promise<HTMLImageElement | null> | null = null;

function loadBackdropImage(): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  if (!cachedBackdropPromise) {
    cachedBackdropPromise = new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = '/images/new-year-backdrop.jpg';
    });
  }
  return cachedBackdropPromise;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = width / height;
  let drawW = width;
  let drawH = height;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > targetRatio) {
    drawH = height;
    drawW = height * imgRatio;
    offsetX = (width - drawW) / 2;
  } else {
    drawW = width;
    drawH = width / imgRatio;
    offsetY = (height - drawH) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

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

interface CanvasStyledWord {
  text: string;
  type: CardMessageSegment['type'];
}

function wrapStyledCanvasSegments(
  ctx: CanvasRenderingContext2D,
  segments: CardMessageSegment[],
  maxWidth: number
): CanvasStyledWord[][] {
  const tokens: Array<CanvasStyledWord | { newline: true }> = [];

  for (let sIdx = 0; sIdx < segments.length; sIdx += 1) {
    const seg = segments[sIdx];
    const parts = seg.text.split(/(\r?\n)/);
    for (const part of parts) {
      if (part === '\n' || part === '\r\n') {
        tokens.push({ newline: true });
        continue;
      }
      const words = part.trim().split(/\s+/).filter(Boolean);
      for (const word of words) {
        tokens.push({ text: word, type: seg.type });
      }
    }
  }

  const lines: CanvasStyledWord[][] = [];
  let currentLine: CanvasStyledWord[] = [];
  let currentWidth = 0;
  const spaceW = ctx.measureText(' ').width;

  for (const token of tokens) {
    if ('newline' in token) {
      lines.push(currentLine);
      currentLine = [];
      currentWidth = 0;
      continue;
    }

    const wWidth = ctx.measureText(token.text).width;
    const needed = currentLine.length > 0 ? currentWidth + spaceW + wWidth : wWidth;
    if (needed <= maxWidth || currentLine.length === 0) {
      currentLine.push(token);
      currentWidth = needed;
    } else {
      lines.push(currentLine);
      currentLine = [token];
      currentWidth = wWidth;
    }
  }

  if (currentLine.length > 0 || lines.length === 0) {
    lines.push(currentLine);
  }

  return lines;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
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

export interface RenderCardExportOptions {
  /** 'status' = 1080x1920 (9:16 WhatsApp Status / Stories), 'card' = 1080x1350 */
  format?: 'status' | 'card';
  /** Optional short public URL (canonical footer always shows https://fin2026-2027.vercel.app/) */
  shareUrl?: string;
}

/**
 * Renders an opened New Year's card as a gorgeous festive letter sheet ("hoja escrita")
 * with the written message, heartfelt signature, and small canonical URL at the bottom.
 */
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
  const isSnow = card.style === 'snow';
  const backdropImg = await loadBackdropImage();

  // 1. Atmospheric midnight celebration background
  if (backdropImg) {
    drawCoverImage(ctx, backdropImg, width, height);
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, 'rgba(6, 10, 22, 0.84)');
    scrim.addColorStop(0.5, 'rgba(8, 12, 24, 0.72)');
    scrim.addColorStop(0.84, 'rgba(8, 12, 24, 0.45)');
    scrim.addColorStop(1, 'rgba(6, 9, 18, 0.88)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else {
    const fallbackBg = ctx.createLinearGradient(0, 0, width, height);
    fallbackBg.addColorStop(0, '#070b16');
    fallbackBg.addColorStop(1, '#1d160c');
    ctx.fillStyle = fallbackBg;
    ctx.fillRect(0, 0, width, height);
  }

  // Soft golden bokeh stars in outer background
  ctx.save();
  for (let i = 0; i < 40; i += 1) {
    const x = ((i * 263 + 41) % (width - 60)) + 30;
    const y = ((i * 397 + 29) % (height - 60)) + 30;
    const radius = (i % 3) + 1.4;
    ctx.globalAlpha = 0.16 + (i % 4) * 0.06;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 2. Top festive header over backdrop
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    '✦ TARJETA DE FIN DE AÑO · 2026 — 2027 ✦',
    width / 2,
    isStatus ? 120 : 88
  );

  // 3. Elevated Festive Letter Sheet ("Hoja Escrita")
  const sheetX = 82;
  const sheetY = isStatus ? 170 : 126;
  const sheetW = width - sheetX * 2;
  const sheetH = isStatus ? 1310 : 1050;
  const sheetR = 44;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 54;
  ctx.shadowOffsetY = 24;

  const sheetGrad = ctx.createLinearGradient(
    sheetX,
    sheetY,
    sheetX + sheetW,
    sheetY + sheetH
  );
  sheetGrad.addColorStop(0, meta.canvasBg[0]);
  sheetGrad.addColorStop(1, meta.canvasBg[1]);
  ctx.fillStyle = sheetGrad;
  drawRoundedRectPath(ctx, sheetX, sheetY, sheetW, sheetH, sheetR);
  ctx.fill();
  ctx.restore();

  // Clip interior details inside the sheet
  ctx.save();
  drawRoundedRectPath(ctx, sheetX, sheetY, sheetW, sheetH, sheetR);
  ctx.clip();

  // Subtle stationery writing lines inside the letter sheet
  ctx.strokeStyle = isSnow
    ? 'rgba(180, 83, 9, 0.11)'
    : 'rgba(255, 255, 255, 0.065)';
  ctx.lineWidth = 1.5;
  const lineStartY = sheetY + (isStatus ? 300 : 250);
  const lineEndY = sheetY + sheetH - (isStatus ? 260 : 210);
  const lineSpacing = 66;
  for (let ly = lineStartY; ly <= lineEndY; ly += lineSpacing) {
    ctx.beginPath();
    ctx.moveTo(sheetX + 68, ly);
    ctx.lineTo(sheetX + sheetW - 68, ly);
    ctx.stroke();
  }

  // Outer & inner decorative sheet frames
  ctx.strokeStyle = meta.canvasBorder;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, sheetX + 20, sheetY + 20, sheetW - 40, sheetH - 40, 30);
  ctx.stroke();

  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, sheetX + 34, sheetY + 34, sheetW - 68, sheetH - 68, 22);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Sheet top dedication header ("PARA [NOMBRE]")
  ctx.fillStyle = meta.canvasAccent;
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('PARA', width / 2, sheetY + 96);

  ctx.fillStyle = meta.canvasText;
  ctx.font = '700 40px Georgia, serif';
  const titleLines = wrapCanvasText(ctx, boardTitle, sheetW - 150).slice(0, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, sheetY + 148 + idx * 48);
  });

  // Ornamental divider
  const dividerY = sheetY + 148 + titleLines.length * 48 + 18;
  ctx.strokeStyle = meta.canvasAccent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, dividerY);
  ctx.lineTo(width / 2 - 22, dividerY);
  ctx.moveTo(width / 2 + 22, dividerY);
  ctx.lineTo(width / 2 + 140, dividerY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = meta.canvasAccent;
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('✦', width / 2, dividerY + 8);

  // Main written message ("el escrito") — supports red moderation notice + random 2027 wish segments
  const message = card.message ?? 'Tarjeta sellada hasta el cañonazo del 31';
  const hasStyledSegments = Boolean(
    card.messageSegments &&
      card.messageSegments.some((s) => s.type !== 'text')
  );
  const fontSize = isStatus
    ? message.length > 460
      ? 30
      : message.length > 340
        ? 34
        : message.length > 240
          ? 38
          : message.length > 150
            ? 44
            : 52
    : message.length > 420
      ? 26
      : message.length > 300
        ? 30
        : message.length > 200
          ? 34
          : message.length > 130
            ? 40
            : 46;
  const lineHeight = Math.round(fontSize * 1.42);
  ctx.font = `italic 400 ${fontSize}px Georgia, serif`;

  const bodyTop = dividerY + 62;
  const bodyBottom = sheetY + sheetH - (isStatus ? 210 : 172);
  const availableHeight = Math.max(160, bodyBottom - bodyTop);
  const maxLines = Math.max(10, Math.floor(availableHeight / lineHeight));

  if (hasStyledSegments && card.messageSegments) {
    const styledLines = wrapStyledCanvasSegments(
      ctx,
      card.messageSegments,
      sheetW - 156
    ).slice(0, maxLines);
    const blockHeight = styledLines.length * lineHeight;
    const startY =
      bodyTop +
      Math.max(0, Math.round((availableHeight - blockHeight) / 2)) +
      fontSize * 0.4;
    const spaceW = ctx.measureText(' ').width;
    const noticeRedColor = isSnow ? '#dc2626' : '#f87171';

    ctx.textAlign = 'left';
    styledLines.forEach((lineWords, lineIdx) => {
      if (lineWords.length === 0) return;
      const widths = lineWords.map((w) => ctx.measureText(w.text).width);
      const totalWidth =
        widths.reduce((a, b) => a + b, 0) +
        spaceW * Math.max(0, lineWords.length - 1);
      let cursorX = width / 2 - totalWidth / 2;
      const drawY = startY + lineIdx * lineHeight;

      lineWords.forEach((word, wIdx) => {
        if (word.type === 'moderation-notice') {
          ctx.fillStyle = noticeRedColor;
        } else if (word.type === 'moderation-wish') {
          ctx.fillStyle = meta.canvasAccent;
        } else {
          ctx.fillStyle = meta.canvasText;
        }
        ctx.fillText(word.text, cursorX, drawY);
        cursorX += widths[wIdx] + spaceW;
      });
    });
    ctx.textAlign = 'center';
  } else {
    ctx.fillStyle = meta.canvasText;
    const lines = wrapCanvasText(ctx, message, sheetW - 156).slice(0, maxLines);
    const blockHeight = lines.length * lineHeight;
    const startY =
      bodyTop +
      Math.max(0, Math.round((availableHeight - blockHeight) / 2)) +
      fontSize * 0.4;

    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, startY + idx * lineHeight);
    });
  }

  // Signature block ("la firma")
  const sigBaseY = sheetY + sheetH - (isStatus ? 118 : 96);
  ctx.strokeStyle = meta.canvasAccent;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 110, sigBaseY - 58);
  ctx.lineTo(width / 2 + 110, sigBaseY - 58);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.fillStyle = meta.canvasText;
  ctx.globalAlpha = 0.68;
  ctx.font = '600 21px system-ui, -apple-system, sans-serif';
  ctx.fillText('Con cariño,', width / 2, sigBaseY - 22);
  ctx.globalAlpha = 1;

  const senderLabel = card.senderName?.trim() || ANONYMOUS_SENDER_LABEL;
  ctx.fillStyle = meta.canvasAccent;
  ctx.font = `italic 700 ${isStatus ? 44 : 38}px Georgia, serif`;
  ctx.fillText(`— ${senderLabel}`, width / 2, sigBaseY + 32);

  ctx.restore(); // end sheet clip

  // 4. Small clean canonical URL at the very bottom
  const footerY = height - (isStatus ? 82 : 56);
  ctx.save();
  ctx.fillStyle = 'rgba(6, 10, 22, 0.72)';
  drawRoundedRectPath(ctx, width / 2 - 255, footerY - 34, 510, 50, 25);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(CANONICAL_APP_URL, width / 2, footerY);
  ctx.restore();

  return canvasToPngBlob(canvas);
}

/**
 * Renders a full-screen 9:16 vertical WhatsApp Status invitation for a user's mural:
 * "DÉJALE UN MENSAJE A [NOMBRE]"
 */
export async function renderBoardStatusInvitePngBlob(
  boardTitle: string,
  slug: string,
  theme: BoardTheme = 'gold-night'
): Promise<Blob> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo generar la imagen vertical de invitación.');
  }

  const backdropImg = await loadBackdropImage();
  if (backdropImg) {
    drawCoverImage(ctx, backdropImg, width, height);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#070b16');
    bg.addColorStop(1, '#20160b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  const themeOverlay: Record<BoardTheme, [string, string, string]> = {
    'gold-night': ['rgba(6,10,22,0.88)', 'rgba(10,14,28,0.62)', '#fde68a'],
    'midnight-blue': ['rgba(4,14,38,0.9)', 'rgba(8,24,58,0.65)', '#bae6fd'],
    'warm-spark': ['rgba(28,8,16,0.9)', 'rgba(44,14,24,0.65)', '#fed7aa'],
    'minimal-white': ['rgba(16,14,12,0.86)', 'rgba(28,24,18,0.62)', '#fef3c7'],
  };
  const [scrimTop, scrimMid, accent] =
    themeOverlay[theme] ?? themeOverlay['gold-night'];

  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  scrim.addColorStop(0, scrimTop);
  scrim.addColorStop(0.46, scrimMid);
  scrim.addColorStop(0.78, 'rgba(8, 12, 24, 0.32)');
  scrim.addColorStop(1, 'rgba(6, 9, 18, 0.86)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // Golden border
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.55)';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, 42, 42, width - 84, height - 84, 46);
  ctx.stroke();

  ctx.textAlign = 'center';

  // Top badge
  ctx.fillStyle = 'rgba(245, 196, 81, 0.18)';
  drawRoundedRectPath(ctx, width / 2 - 290, 118, 580, 62, 31);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('✦ TARJETAS DE FIN DE AÑO · 2026 — 2027 ✦', width / 2, 158);

  // Kicker
  ctx.fillStyle = accent;
  ctx.font = '800 44px system-ui, -apple-system, sans-serif';
  ctx.fillText('DÉJALE UN MENSAJE A', width / 2, 430);

  // Giant Name
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#ffffff';
  const nameFont = boardTitle.length > 22 ? 78 : boardTitle.length > 14 ? 94 : 112;
  ctx.font = `700 ${nameFont}px Georgia, serif`;
  const nameLines = wrapCanvasText(ctx, boardTitle.toUpperCase(), width - 170).slice(0, 2);
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, 555 + idx * Math.round(nameFont * 1.15));
  });
  ctx.restore();

  // Subtitle
  const subY = 555 + nameLines.length * Math.round(nameFont * 1.15) + 52;
  ctx.fillStyle = '#fef3c7';
  ctx.font = '500 36px system-ui, -apple-system, sans-serif';
  const subLines = wrapCanvasText(
    ctx,
    'Escribe un deseo o recuerdo especial. Solo podrá leerlo el 31 de diciembre al sonar el cañonazo.',
    width - 210
  );
  subLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, subY + idx * 50);
  });

  // Highlighted short link badge
  const pillY = subY + subLines.length * 50 + 56;
  const shortLinkText = `fin2026-2027.vercel.app/${slug}`;
  const pillGrad = ctx.createLinearGradient(width / 2 - 360, pillY, width / 2 + 360, pillY);
  pillGrad.addColorStop(0, '#fbbf24');
  pillGrad.addColorStop(0.5, '#fde68a');
  pillGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = pillGrad;
  drawRoundedRectPath(ctx, width / 2 - 350, pillY, 700, 92, 46);
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.font = '800 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(shortLinkText, width / 2, pillY + 58);

  // Small canonical URL at bottom
  ctx.fillStyle = 'rgba(6, 10, 22, 0.78)';
  drawRoundedRectPath(ctx, width / 2 - 255, height - 134, 510, 52, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(CANONICAL_APP_URL, width / 2, height - 100);

  return canvasToPngBlob(canvas);
}

/**
 * Renders a full-screen 9:16 vertical WhatsApp Status graphic for the main website:
 * "CREA TU MURO DE MENSAJES DE FIN DE AÑO"
 */
export async function renderHomeStatusInvitePngBlob(): Promise<Blob> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo generar la imagen vertical promocional.');
  }

  const backdropImg = await loadBackdropImage();
  if (backdropImg) {
    drawCoverImage(ctx, backdropImg, width, height);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#070b16');
    bg.addColorStop(1, '#20160b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  scrim.addColorStop(0, 'rgba(6, 10, 22, 0.88)');
  scrim.addColorStop(0.46, 'rgba(8, 12, 26, 0.64)');
  scrim.addColorStop(0.78, 'rgba(8, 12, 24, 0.3)');
  scrim.addColorStop(1, 'rgba(6, 9, 18, 0.86)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(245, 196, 81, 0.55)';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, 42, 42, width - 84, height - 84, 46);
  ctx.stroke();

  ctx.textAlign = 'center';

  // Top badge
  ctx.fillStyle = 'rgba(245, 196, 81, 0.18)';
  drawRoundedRectPath(ctx, width / 2 - 260, 122, 520, 62, 31);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('✦ FIN DE AÑO · 2026 — 2027 ✦', width / 2, 162);

  // Giant headline
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#fffbeb';
  ctx.font = '800 88px Georgia, serif';
  const headlineLines = wrapCanvasText(
    ctx,
    'CREA TU MURO DE MENSAJES DE FIN DE AÑO',
    width - 170
  );
  headlineLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, 410 + idx * 106);
  });
  ctx.restore();

  const subY = 410 + headlineLines.length * 106 + 44;
  ctx.fillStyle = '#fef3c7';
  ctx.font = '500 36px system-ui, -apple-system, sans-serif';
  const subLines = wrapCanvasText(
    ctx,
    'Recibe tarjetas privadas de tus amigos y familia. Se abren el 31 de diciembre al sonar el cañonazo.',
    width - 210
  );
  subLines.forEach((line, idx) => {
    ctx.fillText(line, width / 2, subY + idx * 52);
  });

  const pillY = subY + subLines.length * 52 + 56;
  const pillGrad = ctx.createLinearGradient(width / 2 - 340, pillY, width / 2 + 340, pillY);
  pillGrad.addColorStop(0, '#fbbf24');
  pillGrad.addColorStop(0.5, '#fde68a');
  pillGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = pillGrad;
  drawRoundedRectPath(ctx, width / 2 - 330, pillY, 660, 92, 46);
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.font = '800 34px system-ui, -apple-system, sans-serif';
  ctx.fillText('Crea el tuyo gratis ahora', width / 2, pillY + 58);

  // Canonical URL at bottom
  ctx.fillStyle = 'rgba(6, 10, 22, 0.78)';
  drawRoundedRectPath(ctx, width / 2 - 255, height - 134, 510, 52, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 196, 81, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(CANONICAL_APP_URL, width / 2, height - 100);

  return canvasToPngBlob(canvas);
}
