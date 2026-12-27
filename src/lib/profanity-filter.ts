import { createHash } from 'node:crypto';
import type {
  AdminModerationMatch,
  CardMessageSegment,
  ProfanityRuleCategory,
} from './types';

export const MODERATION_RED_NOTICE =
  '(En este espacio usaron una palabra detectada como ofensa y el espacio no fue creado para eso)';

export interface ProfanityRuleDefinition {
  id: string;
  label: string;
  category: Exclude<ProfanityRuleCategory, 'custom'>;
  patterns: string[];
  requireDigitBoundary?: boolean;
}

export interface ProfanityModerationConfig {
  globalEnabled: boolean;
  disabledTerms: string[];
  customTerms: string[];
}

export const DEFAULT_MODERATION_CONFIG: ProfanityModerationConfig = {
  globalEnabled: true,
  disabledTerms: [],
  customTerms: [],
};

// 40 oraciones únicas y variadas de buenos deseos para 2027
export const WISH_POOL_2027: readonly string[] = [
  'Que este 2027 te regale salud abundante, paz en tu hogar y momentos siempre más bonitos.',
  'Te deseamos un 2027 luminoso, lleno de alegrías genuinas y días cada vez más hermosos.',
  'Brindemos porque el 2027 traiga abrazos sinceros, metas cumplidas y un camino siempre más bonito.',
  'Que el 2027 supere cada expectativa y llene tu vida de serenidad, amor y sonrisas.',
  'Deseamos que el 2027 sea un año noble contigo, rodeado de gente leal y bendiciones.',
  'Que al llegar el 2027 florezcan tus sueños pendientes y todo a tu alrededor sea más bonito.',
  'Para ti en este 2027: calma en el corazón, éxito en cada proyecto y motivos de sobra para celebrar.',
  'Que el nuevo 2027 te abrace con noticias maravillosas, prosperidad y tardes llenas de risa.',
  'Ojalá cada mañana del 2027 te sorprenda con ilusión nueva, salud firme y alegría compartida.',
  'Que el 2027 escriba el capítulo más dulce, tranquilo y brillante de tu historia.',
  'Por un 2027 mejor en todo sentido, donde la buena vibra nunca falte en tu mesa.',
  'Que la llegada del 2027 te impulse hacia tus metas más grandes con paz y entusiasmo.',
  'Deseamos para tu 2027 viajes inolvidables, cafés con quienes amas y mucha plenitud.',
  'Que el 2027 transforme cada esfuerzo tuyo en logros inmensos y recuerdos siempre más bonitos.',
  'Bienvenido un 2027 lleno de luz, respuestas buenas, bienestar familiar y gratitud.',
  'Que este 2027 te encuentre rodeado de cariño verdadero, estabilidad y sueños hechos realidad.',
  'Te enviamos luz para un 2027 radiante, con salud intacta y días mucho más bonitos.',
  'Que en el 2027 la vida te devuelva multiplicado todo el bien y el amor que entregas.',
  'Por un 2027 de puertas abiertas, oportunidades increíbles y paz en cada paso que des.',
  'Que cada mes del 2027 te acerque a lo que amas y haga tu mundo siempre más bonito.',
  'Deseamos un 2027 próspero y amable, cargado de armonía, risas largas y esperanza viva.',
  'Que este 2027 sea tu año más sereno, más feliz y lleno de pequeños milagros cotidianos.',
  'Brindo por tu 2027: que te sobre salud, trabajo bendecido y abrazos que duren para siempre.',
  'Que el 2027 llegue con aire fresco, energía bonita y victorias que celebremos contigo.',
  'Ojalá el 2027 te premie con descanso merecido, amor bonito y éxitos en todo lo que emprendas.',
  'Que en este 2027 nunca falte un motivo para brindar ni una mano amiga cerca de ti.',
  'Deseamos que el 2027 ilumine tu hogar con armonía, abundancia y momentos inolvidables.',
  'Que el cañonazo abra un 2027 extraordinario para ti y los tuyos, mucho mejor y más bonito.',
  'Para tu 2027 pedimos alegría sencilla, mente tranquila y sueños cumpliéndose uno a uno.',
  'Que el 2027 te regale la certeza de estar justo donde eres feliz y muy querido.',
  'Por un 2027 lleno de comienzos valientes, bendiciones inesperadas y paz duradera.',
  'Que cada semana del 2027 te traiga razones reales para sonreír con el corazón lleno.',
  'Deseamos que el 2027 te sorprenda con amor del bueno, salud plena y días luminosos.',
  'Que el nuevo año 2027 haga brillar tus talentos y vuelva cada jornada más bonita.',
  'Un brindis especial por un 2027 gentil, abundante en afecto y lleno de buenas noticias.',
  'Que este 2027 sea el inicio de tu etapa más hermosa, próspera y llena de calma.',
  'Deseamos que el 2027 cuide de tu familia, multiplique tus alegrías y cumpla tus anhelos.',
  'Que en el 2027 encuentres inspiración diaria, compañía sincera y felicidad sin medida.',
  'Salud por un mejor 2027 para ti: lleno de nobleza, logros compartidos y luz propia.',
  'Que el 2027 te regale 365 días para agradecer, crecer y disfrutar de todo lo bonito.',
];

// Reglas ordenadas de frases largas/compuestas a palabras individuales
export const VENEZUELAN_PROFANITY_RULES: readonly ProfanityRuleDefinition[] = [
  {
    id: 'cono_de_tu_madre',
    label: 'coño de tu madre',
    category: 'strong',
    patterns: [
      'co[ñn][o0](?:\\s+(?:de|e)\\s+|\\s+e\\s*)(?:tu|su|la)\\s+(?:maldit[a@]|mardit[a@]|put[a@]|gran)?\\s*madre',
      'co[ñn]oesumadre',
      'conoesumadre',
      'cdtm',
      'ctm',
    ],
    requireDigitBoundary: true,
  },
  {
    id: 'hijo_de_puta',
    label: 'hijo de puta / hdp',
    category: 'strong',
    patterns: [
      'hij[oa@4]s?\\s+(?:de|e)\\s+(?:la\\s+gran\\s+|tu\\s+)?(?:put[oa@4]|perr[a@4]|maldit[a@4])s?',
      'hijueput[oa@4]s?',
      'hpta',
      'hdp',
      'hp',
    ],
    requireDigitBoundary: true,
  },
  {
    id: 'mal_parida',
    label: 'mal parida / malparido',
    category: 'strong',
    patterns: [
      'mal\\s*parid[oa@4]s?',
      'mal\\s*nac[i1l]d[oa@4]s?',
      'm[a@4]l\\s*par[i1l]d[oa@4]s?',
    ],
  },
  {
    id: 'la_concha_de_tu_madre',
    label: 'concha de tu madre',
    category: 'strong',
    patterns: ['(?:la\\s+)?concha\\s+(?:de|e)\\s+tu\\s+madre'],
  },
  {
    id: 'vete_a_la_mierda',
    label: 'vete a la mierda / verga',
    category: 'strong',
    patterns: [
      '(?:vete|anda|andate|vayanse|va[yi]anse)\\s+(?:a|pa)\\s+(?:la\\s+)?(?:mierd[a@4]|verg[a@4]|chingada|monda|porra)',
      'a\\s+la\\s+(?:mierd[a@4]|verg[a@4])',
    ],
  },
  {
    id: 'cara_de_verga',
    label: 'cara de verga / huevo',
    category: 'venezuelan',
    patterns: [
      'car[ae@4]\\s*(?:e|de)\\s*(?:verg[a@4]|huev[o0]|g[uü]ev[o0]|mond[a@4]|pich[a@4]|cul[o0]|nalg[a@4])s?',
    ],
  },
  {
    id: 'chupa_verga',
    label: 'chupa verga / huevo / chúpalo',
    category: 'venezuelan',
    patterns: [
      'chup[a@4]\\s*(?:verg[a@4]|huev[o0]|g[uü]ev[o0]|pich[a@4]|bol[a@4]|pip[i1])s?',
      'chupamela',
      'chupame\\s+el\\s+(?:g[uü]evo|huevo|pipi|culo|guebo)',
      'chupalo',
    ],
  },
  {
    id: 'lambe_verga',
    label: 'lambe verga / culo / jalabolas',
    category: 'venezuelan',
    patterns: [
      'lambe\\s*(?:verg[a@4]|cul[o0]|bol[a@4]|g[uü]ev[o0]|huev[o0])s?',
      'jala\\s*bol[a@4]s?',
    ],
  },
  {
    id: 'come_mierda',
    label: 'come mierda',
    category: 'venezuelan',
    patterns: ['come\\s*mierd[a@4]s?'],
  },
  {
    id: 'puta',
    label: 'puta / puto',
    category: 'strong',
    patterns: [
      'p[u\\*]+t[oa@4]s?',
      'put[i1]c[oa@4]s?',
      'put[a@4]\\s*madre',
      'reput[a@4]s?',
    ],
  },
  {
    id: 'marico',
    label: 'marico',
    category: 'venezuelan',
    patterns: ['m[a@4]r[i1l]c[o0]s?', 'marik[o0]s?'],
  },
  {
    id: 'marica',
    label: 'marica / maricón',
    category: 'venezuelan',
    patterns: [
      'm[a@4]r[i1l]c[a@4]s?',
      'marik[a@4]s?',
      'maricon(?:a|as|es|cit[oa]s?)?',
    ],
  },
  {
    id: 'zorra',
    label: 'zorra / zorrilla',
    category: 'strong',
    patterns: ['z[o0]rr[a@4]s?', 'zorrill[a@4]s?'],
  },
  {
    id: 'becerra',
    label: 'becerra / becerro',
    category: 'venezuelan',
    patterns: ['becerr[oa@4]s?', 'becerrit[oa@4]s?'],
  },
  {
    id: 'cono',
    label: 'coño / coñazo',
    category: 'venezuelan',
    patterns: ['coñ[oa@4]s?', 'coñaz[o0]s?'],
  },
  {
    id: 'mamaguevo',
    label: 'mamagüevo / mamahuevo / mmg',
    category: 'venezuelan',
    patterns: [
      'mam[a@4]g[uü]e[bv][oa@4]s?',
      'mam[a@4]h[uü]e[bv][oa@4]s?',
      'mmgv?',
    ],
    requireDigitBoundary: true,
  },
  {
    id: 'verga',
    label: 'verga',
    category: 'venezuelan',
    patterns: ['verg[a@4]s?', 'vergacion'],
  },
  {
    id: 'huevon',
    label: 'güevón / huevón / webón',
    category: 'venezuelan',
    patterns: [
      '(?:g[uü]e|hue|we|w)[bv]on(?:a|as|es|cit[oa]s?|ad[oa]s?)?',
      '(?:we|hue)on(?:a|as|es)?',
    ],
  },
  {
    id: 'pajuo',
    label: 'pajuo / pajúa',
    category: 'venezuelan',
    patterns: ['paju[oa@4]s?', 'pajud[oa@4]s?'],
  },
  {
    id: 'gafo',
    label: 'gafo / gafa',
    category: 'venezuelan',
    patterns: ['gaf[oa@4]s?'],
  },
  {
    id: 'maldito',
    label: 'maldito / mardito',
    category: 'venezuelan',
    patterns: ['maldit[oa@4]s?', 'mardit[oa@4]s?'],
  },
  {
    id: 'perra',
    label: 'perra',
    category: 'strong',
    patterns: ['perr[a@4]s?'],
  },
  {
    id: 'mierda',
    label: 'mierda / mojón',
    category: 'general',
    patterns: ['mierd[a@4]s?', 'mierder[oa]s?', 'mojon(?:es|er[oa]s?)?'],
  },
  {
    id: 'gonorrea',
    label: 'gonorrea',
    category: 'strong',
    patterns: ['gonorreas?'],
  },
  {
    id: 'cabron',
    label: 'cabrón / cabrona',
    category: 'strong',
    patterns: ['cabron(?:a|as|es)?'],
  },
  {
    id: 'pendejo',
    label: 'pendejo / pendeja',
    category: 'general',
    patterns: ['pendej[oa@4]s?', 'pendejad[a@4]s?'],
  },
  {
    id: 'culo',
    label: 'culo / culero',
    category: 'general',
    patterns: ['culer[oa@4]s?', 'cul[o0]s?'],
  },
  {
    id: 'idiota_imbecil',
    label: 'idiota / imbécil / estúpido',
    category: 'general',
    patterns: [
      'idiot[a@4]s?',
      'imbecil(?:es)?',
      'estupid[oa@4]s?',
      'retrasad[oa@4]s?',
      'tarad[oa@4]s?',
    ],
  },
  {
    id: 'desgraciado',
    label: 'desgraciado / miserable / escoria',
    category: 'general',
    patterns: [
      'desgraciad[oa@4]s?',
      'miserables?',
      'asqueros[oa@4]s?',
      'escorias?',
    ],
  },
  {
    id: 'bruja_rata',
    label: 'bruja / rata / ladilla',
    category: 'venezuelan',
    patterns: ['bruj[a@4]s?', 'rat[a@4]s?', 'ladill[a@4]s?'],
  },
  {
    id: 'singao',
    label: 'singao / cogido',
    category: 'strong',
    patterns: ['sing[a@4](?:o|r|d[oa])s?', 'foll[a@4](?:r|d[oa])s?'],
  },
  {
    id: 'english_profanity',
    label: 'ofensas en inglés (fuck / bitch / asshole)',
    category: 'general',
    patterns: [
      'fuck(?:ing|ed|er|ers|s)?',
      'bitch(?:es|ing)?',
      'asshole(?:s)?',
      'whore(?:s)?',
      'slut(?:s)?',
    ],
  },
];

const LETTER_REGEX = /[\p{L}_]/u;
const LETTER_OR_DIGIT_REGEX = /[\p{L}\p{N}_]/u;
const COMBINING_MARKS_REGEX = /[\u0300-\u036f]/g;

interface NormalizedTextMapping {
  normalized: string;
  origStarts: number[];
  origEnds: number[];
}

interface RawDetectedMatch {
  matchKey: string;
  termId: string;
  termLabel: string;
  category: ProfanityRuleCategory;
  matchedText: string;
  start: number;
  end: number;
}

/**
 * Normaliza un texto a minúsculas sin diacríticos conservando la 'ñ'
 * y manteniendo el mapa exacto de índices hacia el texto original.
 */
function buildNormalizedMapping(raw: string): NormalizedTextMapping {
  let normalized = '';
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  let i = 0;
  while (i < raw.length) {
    const codePoint = raw.codePointAt(i);
    if (codePoint === undefined) break;
    const unitLen = codePoint > 0xffff ? 2 : 1;
    const charStart = i;
    i += unitLen;

    // Saltar marcas combinadas sueltas si existieran
    const ch = raw.slice(charStart, i);
    if (ch.replace(COMBINING_MARKS_REGEX, '') === '') {
      if (origEnds.length > 0) {
        origEnds[origEnds.length - 1] = i;
      }
      continue;
    }

    // Incluir posibles marcas combinadas que sigan inmediatamente al carácter base
    let spanEnd = i;
    while (
      spanEnd < raw.length &&
      raw[spanEnd].replace(COMBINING_MARKS_REGEX, '') === ''
    ) {
      spanEnd += 1;
    }
    i = spanEnd;

    let base: string;
    if (ch === 'ñ' || ch === 'Ñ') {
      base = 'ñ';
    } else {
      base = ch.toLowerCase().normalize('NFD').replace(COMBINING_MARKS_REGEX, '');
      if (base.length !== 1) {
        base = ch.toLowerCase();
      }
    }

    for (let k = 0; k < base.length; k += 1) {
      normalized += base[k];
      origStarts.push(charStart);
      origEnds.push(spanEnd);
    }
  }

  return { normalized, origStarts, origEnds };
}

function normalizeCustomTerm(rawTerm: string): string {
  return buildNormalizedMapping(rawTerm).normalized.trim().replace(/\s+/g, ' ');
}

export function buildCustomRuleId(term: string): string {
  const normalized = normalizeCustomTerm(term);
  const hash = createHash('sha256')
    .update(normalized)
    .digest('hex')
    .slice(0, 8);
  const slugPart = normalized
    .replace(/ñ/g, 'n')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return `custom_${slugPart || 'term'}_${hash}`;
}

function escapeRegexLiteral(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasValidWordBoundaries(
  normalized: string,
  start: number,
  end: number,
  requireDigitBoundary: boolean
): boolean {
  const boundaryRe = requireDigitBoundary ? LETTER_OR_DIGIT_REGEX : LETTER_REGEX;
  if (start > 0 && boundaryRe.test(normalized[start - 1])) {
    return false;
  }
  if (end < normalized.length && boundaryRe.test(normalized[end])) {
    return false;
  }
  return true;
}

export interface CompiledProfanityRule {
  id: string;
  label: string;
  category: ProfanityRuleCategory;
  isCustom: boolean;
  regex: RegExp;
  requireDigitBoundary: boolean;
}

export function getAllProfanityRules(
  customTerms: readonly string[] = []
): CompiledProfanityRule[] {
  const compiled: CompiledProfanityRule[] = VENEZUELAN_PROFANITY_RULES.map(
    (rule) => ({
      id: rule.id,
      label: rule.label,
      category: rule.category,
      isCustom: false,
      regex: new RegExp(`(?:${rule.patterns.join('|')})`, 'gu'),
      requireDigitBoundary: Boolean(rule.requireDigitBoundary),
    })
  );

  const seenCustomIds = new Set<string>();
  for (const rawCustom of customTerms) {
    const clean = normalizeCustomTerm(rawCustom);
    if (clean.length < 2) continue;
    const id = buildCustomRuleId(clean);
    if (seenCustomIds.has(id)) continue;
    seenCustomIds.add(id);

    const pattern = escapeRegexLiteral(clean).replace(/\\ /g, '\\s+');
    compiled.push({
      id,
      label: rawCustom.trim(),
      category: 'custom',
      isCustom: true,
      regex: new RegExp(pattern, 'gu'),
      requireDigitBoundary: clean.length <= 3,
    });
  }

  return compiled;
}

export function detectProfanityMatches(
  rawMessage: string,
  customTerms: readonly string[] = []
): RawDetectedMatch[] {
  if (!rawMessage || !rawMessage.trim()) {
    return [];
  }

  const { normalized, origStarts, origEnds } = buildNormalizedMapping(rawMessage);
  const rules = getAllProfanityRules(customTerms);

  const candidateMatches: Array<{
    termId: string;
    termLabel: string;
    category: ProfanityRuleCategory;
    normStart: number;
    normEnd: number;
    start: number;
    end: number;
    matchedText: string;
  }> = [];

  for (const rule of rules) {
    rule.regex.lastIndex = 0;
    let execResult: RegExpExecArray | null;
    while ((execResult = rule.regex.exec(normalized)) !== null) {
      const matched = execResult[0];
      if (!matched) {
        rule.regex.lastIndex += 1;
        continue;
      }

      const normStart = execResult.index;
      const normEnd = normStart + matched.length;
      if (
        !hasValidWordBoundaries(
          normalized,
          normStart,
          normEnd,
          rule.requireDigitBoundary
        )
      ) {
        continue;
      }

      const origStart = origStarts[normStart] ?? 0;
      const origEnd = origEnds[normEnd - 1] ?? rawMessage.length;
      if (origEnd <= origStart) continue;

      candidateMatches.push({
        termId: rule.id,
        termLabel: rule.label,
        category: rule.category,
        normStart,
        normEnd,
        start: origStart,
        end: origEnd,
        matchedText: rawMessage.slice(origStart, origEnd),
      });
    }
  }

  if (candidateMatches.length === 0) {
    return [];
  }

  // Ordenar por inicio ascendente y, ante empate, la frase más larga primero (evita solapamientos)
  candidateMatches.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start;
    return b.end - b.start - (a.end - a.start);
  });

  const nonOverlapping: typeof candidateMatches = [];
  let lastEnd = -1;
  for (const item of candidateMatches) {
    if (item.start >= lastEnd) {
      nonOverlapping.push(item);
      lastEnd = item.end;
    }
  }

  // Asignar clave estable por aparición de cada término dentro de la tarjeta (ej. cono#0, marico#0)
  const termOrdinals = new Map<string, number>();
  return nonOverlapping.map((item) => {
    const ordinal = termOrdinals.get(item.termId) ?? 0;
    termOrdinals.set(item.termId, ordinal + 1);
    return {
      matchKey: `${item.termId}#${ordinal}`,
      termId: item.termId,
      termLabel: item.termLabel,
      category: item.category,
      matchedText: item.matchedText,
      start: item.start,
      end: item.end,
    };
  });
}

/**
 * Selecciona de forma seudoaleatoria pero consistente por tarjeta/ocurrencia
 * una oración distinta de buenos deseos para el 2027.
 */
export function pickRandom2027Wish(
  cardId: string,
  matchIndex: number,
  termId: string
): string {
  const digest = createHash('sha256')
    .update(`${cardId}::${matchIndex}::${termId}`)
    .digest();
  const idx = digest.readUInt32BE(0) % WISH_POOL_2027.length;
  return WISH_POOL_2027[idx];
}

export interface AppliedModerationResult {
  hasDetections: boolean;
  wasModified: boolean;
  filteredMessage: string;
  segments: CardMessageSegment[];
  matches: AdminModerationMatch[];
  cardFilterDisabled: boolean;
}

export function applyProfanityModeration(
  cardId: string,
  rawMessage: string,
  config: ProfanityModerationConfig,
  disabledMatchKeysForCard?: ReadonlySet<string>
): AppliedModerationResult {
  const rawMatches = detectProfanityMatches(rawMessage, config.customTerms);
  const cardFilterDisabled = Boolean(disabledMatchKeysForCard?.has('*'));

  if (rawMatches.length === 0) {
    return {
      hasDetections: false,
      wasModified: false,
      filteredMessage: rawMessage,
      segments: [{ type: 'text', text: rawMessage }],
      matches: [],
      cardFilterDisabled,
    };
  }

  const disabledTermsSet = new Set(config.disabledTerms);
  const matches: AdminModerationMatch[] = rawMatches.map((m, idx) => {
    const ruleDisabled = disabledTermsSet.has(m.termId);
    const occurrenceDisabled =
      cardFilterDisabled || Boolean(disabledMatchKeysForCard?.has(m.matchKey));
    const effectiveFiltered =
      config.globalEnabled && !ruleDisabled && !occurrenceDisabled;

    return {
      matchKey: m.matchKey,
      termId: m.termId,
      termLabel: m.termLabel,
      matchedText: m.matchedText,
      start: m.start,
      end: m.end,
      ruleDisabled,
      occurrenceDisabled,
      effectiveFiltered,
      replacementWish: pickRandom2027Wish(cardId, idx, m.termId),
    };
  });

  const segments: CardMessageSegment[] = [];
  let cursor = 0;
  let wasModified = false;

  const pushTextSegment = (chunk: string) => {
    if (!chunk) return;
    const prev = segments[segments.length - 1];
    if (prev && prev.type === 'text') {
      prev.text += chunk;
    } else {
      segments.push({ type: 'text', text: chunk });
    }
  };

  for (const m of matches) {
    if (!m.effectiveFiltered) {
      continue;
    }

    wasModified = true;

    const beforeChunk = rawMessage.slice(cursor, m.start);
    pushTextSegment(beforeChunk);

    // Asegurar separación limpia si había texto pegado antes (ej. "Hola,puta")
    const lastSeg = segments[segments.length - 1];
    if (
      lastSeg &&
      (lastSeg.type !== 'text' ||
        (/\S$/.test(lastSeg.text) && !/[("¡¿]$/.test(lastSeg.text)))
    ) {
      pushTextSegment(' ');
    }

    segments.push({
      type: 'moderation-notice',
      text: MODERATION_RED_NOTICE,
    });
    segments.push({
      type: 'moderation-wish',
      text: m.replacementWish,
    });

    cursor = m.end;

    // Si justo después viene texto no vacío sin espacio inicial (y no es signo de puntuación), añadimos espacio separador al avanzar
    const afterChar = rawMessage[cursor];
    if (
      afterChar !== undefined &&
      !/\s/.test(afterChar) &&
      !/^[.,;:!?)]/.test(afterChar)
    ) {
      pushTextSegment(' ');
    }
  }

  if (cursor < rawMessage.length) {
    pushTextSegment(rawMessage.slice(cursor));
  }

  if (!wasModified) {
    return {
      hasDetections: true,
      wasModified: false,
      filteredMessage: rawMessage,
      segments: [{ type: 'text', text: rawMessage }],
      matches,
      cardFilterDisabled,
    };
  }

  const filteredMessage = segments
    .map((seg, index) => {
      if (seg.type === 'moderation-wish') {
        const prevType = segments[index - 1]?.type;
        return prevType === 'moderation-notice' ? ` ${seg.text}` : seg.text;
      }
      return seg.text;
    })
    .join('')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  return {
    hasDetections: true,
    wasModified: true,
    filteredMessage,
    segments,
    matches,
    cardFilterDisabled,
  };
}
