import type { BoardTheme, CardStyle } from './types';

// Justo al terminar el 31 de diciembre de 2026, al sonar el cañonazo (00:00:00 del 01/01/2027, hora Venezuela UTC-4)
export const DEFAULT_UNLOCK_ISO = '2027-01-01T00:00:00-04:00';
export const DEFAULT_UNLOCK_MS = Date.parse(DEFAULT_UNLOCK_ISO);
export const BOARD_RETENTION_DAYS = 30;
export const BOARD_RETENTION_MS = BOARD_RETENTION_DAYS * 24 * 60 * 60 * 1000;
export const MAX_MESSAGE_LENGTH = 400;
export const MAX_SENDER_LENGTH = 40;
export const MAX_TITLE_LENGTH = 80;
export const MIN_OWNER_PASSWORD_LENGTH = 4;
export const MAX_OWNER_PASSWORD_LENGTH = 64;
export const ANONYMOUS_SENDER_LABEL = 'Anónimo';

// 4-char short random slug alphabet (sin caracteres ambiguos 0/o/1/i/l)
export const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const SLUG_LENGTH = 4;

export const RESERVED_SLUGS = new Set([
  'abrir',
  'admin',
  'cafe',
  'apoyar',
  'api',
  'm',
  'auth',
  'login',
  'logout',
  'next',
  'static',
  'public',
  'assets',
  'robots',
  'sitemap',
  'favicon',
  'manifest',
]);

export const OWNER_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const OWNER_CODE_LENGTH = 10;

export interface ThemeMeta {
  id: BoardTheme;
  label: string;
  description: string;
  isLight: boolean;
  bgClass: string;
  accentHex: string;
  badgeClass: string;
  previewGradient: string;
}

export const THEME_META: Record<BoardTheme, ThemeMeta> = {
  'gold-night': {
    id: 'gold-night',
    label: 'Noche Dorada',
    description: 'Cielo nocturno profundo con destellos dorados de brindis.',
    isLight: false,
    bgClass: 'bg-[#080c17] text-amber-50',
    accentHex: '#f5c451',
    badgeClass: 'border-amber-400/35 bg-amber-400/10 text-amber-200',
    previewGradient: 'from-[#090e1c] via-[#13192e] to-[#2b2110]',
  },
  'midnight-blue': {
    id: 'midnight-blue',
    label: 'Medianoche Azul',
    description: 'Azul estelar frío con luces plateadas y oro champán.',
    isLight: false,
    bgClass: 'bg-[#061126] text-sky-50',
    accentHex: '#93c5fd',
    badgeClass: 'border-sky-300/35 bg-sky-400/10 text-sky-200',
    previewGradient: 'from-[#061126] via-[#0d2247] to-[#1e3a5f]',
  },
  'warm-spark': {
    id: 'warm-spark',
    label: 'Chispa Cálida',
    description: 'Vino festivo y brasas doradas de celebración familiar.',
    isLight: false,
    bgClass: 'bg-[#170910] text-orange-50',
    accentHex: '#fb923c',
    badgeClass: 'border-orange-300/35 bg-orange-400/10 text-orange-200',
    previewGradient: 'from-[#170910] via-[#2e101c] to-[#471d14]',
  },
  'minimal-white': {
    id: 'minimal-white',
    label: 'Nieve Elegante',
    description: 'Marfil invernal luminoso con acentos en oro envejecido.',
    isLight: true,
    bgClass: 'bg-[#faf7f0] text-stone-900',
    accentHex: '#b45309',
    badgeClass: 'border-amber-700/25 bg-amber-100/80 text-amber-900',
    previewGradient: 'from-[#fcfaf5] via-[#f5efe2] to-[#eadec5]',
  },
};

export interface CardStyleMeta {
  id: CardStyle;
  label: string;
  tagline: string;
  surfaceClass: string;
  envelopeClass: string;
  accentDot: string;
  canvasBg: [string, string];
  canvasBorder: string;
  canvasText: string;
  canvasAccent: string;
}

export const CARD_STYLE_META: Record<CardStyle, CardStyleMeta> = {
  classic: {
    id: 'classic',
    label: 'Dorado Clásico',
    tagline: 'Terciopelo nocturno y filo dorado',
    surfaceClass:
      'bg-gradient-to-br from-[#161c2f] via-[#101524] to-[#1f1a10] border-amber-400/40 text-amber-50',
    envelopeClass:
      'bg-gradient-to-br from-[#1c233a] to-[#121726] border-amber-400/45 text-amber-100',
    accentDot: 'bg-amber-400',
    canvasBg: ['#141a2d', '#241c0d'],
    canvasBorder: '#f5c451',
    canvasText: '#fef3c7',
    canvasAccent: '#fbbf24',
  },
  spark: {
    id: 'spark',
    label: 'Chispa Festiva',
    tagline: 'Fuegos artificiales y champán',
    surfaceClass:
      'bg-gradient-to-br from-[#2a170c] via-[#1f1116] to-[#2e1e0a] border-orange-300/45 text-orange-50',
    envelopeClass:
      'bg-gradient-to-br from-[#341c0e] to-[#211216] border-orange-300/45 text-orange-100',
    accentDot: 'bg-orange-400',
    canvasBg: ['#2a170c', '#2b1321'],
    canvasBorder: '#fdba74',
    canvasText: '#ffedd5',
    canvasAccent: '#fb923c',
  },
  pine: {
    id: 'pine',
    label: 'Pino Navideño',
    tagline: 'Bosque invernal y latón cálido',
    surfaceClass:
      'bg-gradient-to-br from-[#0c241b] via-[#091c16] to-[#182914] border-emerald-400/40 text-emerald-50',
    envelopeClass:
      'bg-gradient-to-br from-[#103024] to-[#0a1f18] border-emerald-400/45 text-emerald-100',
    accentDot: 'bg-emerald-400',
    canvasBg: ['#0b241b', '#172914'],
    canvasBorder: '#6ee7b7',
    canvasText: '#ecfdf5',
    canvasAccent: '#fbbf24',
  },
  crimson: {
    id: 'crimson',
    label: 'Nochebuena',
    tagline: 'Carmesí cálido y borde oro',
    surfaceClass:
      'bg-gradient-to-br from-[#330d18] via-[#240a14] to-[#2d120c] border-rose-300/40 text-rose-50',
    envelopeClass:
      'bg-gradient-to-br from-[#3d111e] to-[#260b14] border-rose-300/45 text-rose-100',
    accentDot: 'bg-rose-400',
    canvasBg: ['#330d18', '#240a14'],
    canvasBorder: '#fda4af',
    canvasText: '#ffe4e6',
    canvasAccent: '#fcd34d',
  },
  snow: {
    id: 'snow',
    label: 'Nieve de Invierno',
    tagline: 'Papel marfil y tinta nocturna',
    surfaceClass:
      'bg-gradient-to-br from-[#fffdf8] via-[#f7f2e7] to-[#efe6d4] border-amber-700/30 text-stone-900',
    envelopeClass:
      'bg-gradient-to-br from-[#fffcf4] to-[#efe6d4] border-amber-700/35 text-stone-800',
    accentDot: 'bg-amber-600',
    canvasBg: ['#fdfaf2', '#eee3cc'],
    canvasBorder: '#b45309',
    canvasText: '#1c1917',
    canvasAccent: '#b45309',
  },
  aurora: {
    id: 'aurora',
    label: 'Brindis Estelar',
    tagline: 'Índigo profundo y reflejos violeta',
    surfaceClass:
      'bg-gradient-to-br from-[#161336] via-[#10162f] to-[#1e1538] border-indigo-300/45 text-indigo-50',
    envelopeClass:
      'bg-gradient-to-br from-[#1c1842] to-[#121633] border-indigo-300/45 text-indigo-100',
    accentDot: 'bg-indigo-400',
    canvasBg: ['#161336', '#1e1538'],
    canvasBorder: '#a5b4fc',
    canvasText: '#e0e7ff',
    canvasAccent: '#fde68a',
  },
};

export const CAFE_PAYMENT_DATA = {
  authorName: 'José Herrera',
  pagoMovil: {
    bankCode: '0102',
    bankLabel: 'Banco de Venezuela (0102)',
    idNumber: '15949430',
    phone: '04141448515',
    notice: 'Solo para pagos dentro de Venezuela',
  },
  usdt: {
    network: 'Ethereum (ERC-20)',
    address: '0x3556f3157068ea5287244a1c13276873c29af0d3',
    notice: 'Envía únicamente USDT por red ERC-20',
  },
} as const;
