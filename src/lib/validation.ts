import { z } from 'zod';
import {
  DEFAULT_UNLOCK_MS,
  MAX_MESSAGE_LENGTH,
  MAX_OWNER_PASSWORD_LENGTH,
  MAX_SENDER_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_OWNER_PASSWORD_LENGTH,
  RESERVED_SLUGS,
} from './constants';
import { BOARD_THEMES, CARD_STYLES } from './types';

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const ISO_DATE_PREFIX_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export const SLUG_REGEX = /^[a-z0-9-]{4,80}$/;
export const SLUG_LOOKUP_REGEX = /^[a-z0-9-]{3,80}$/;
const MIN_UNLOCK_YEAR = 2025;
const MAX_UNLOCK_YEAR = 2035;
const MAX_EXPIRES_YEAR = 2036;

export function sanitizeText(value: string): string {
  return value.replace(/\r\n?/g, '\n').replace(CONTROL_CHARS_REGEX, '').trim();
}

export function getFirstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Datos de entrada inválidos.';
}

function parseTimestampValue(
  value: number | string,
  ctx: z.RefinementCtx,
  label: string,
  minYear: number,
  maxYear: number
): number {
  let ms: number;

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      ctx.addIssue({
        code: 'custom',
        message: `${label} no es un número válido.`,
      });
      return z.NEVER;
    }
    ms = Math.trunc(value);
  } else {
    const trimmed = value.trim();
    if (!trimmed || !ISO_DATE_PREFIX_REGEX.test(trimmed)) {
      ctx.addIssue({
        code: 'custom',
        message: `${label} debe tener un formato ISO válido.`,
      });
      return z.NEVER;
    }
    const parsed = Date.parse(trimmed);
    if (Number.isNaN(parsed)) {
      ctx.addIssue({
        code: 'custom',
        message: `${label} no es válida.`,
      });
      return z.NEVER;
    }
    ms = Math.trunc(parsed);
  }

  const year = new Date(ms).getUTCFullYear();
  if (!Number.isFinite(year) || year < minYear || year > maxYear) {
    ctx.addIssue({
      code: 'custom',
      message: `${label} debe estar entre ${minYear} y ${maxYear}.`,
    });
    return z.NEVER;
  }

  return ms;
}

const optionalUnlockAtSchema = z
  .union([z.number(), z.string()])
  .optional()
  .transform((value, ctx): number | undefined => {
    if (value === undefined) {
      return undefined;
    }
    return parseTimestampValue(
      value,
      ctx,
      'La fecha de apertura',
      MIN_UNLOCK_YEAR,
      MAX_UNLOCK_YEAR
    );
  });

const optionalExpiresAtSchema = z
  .union([z.number(), z.string()])
  .optional()
  .transform((value, ctx): number | undefined => {
    if (value === undefined) {
      return undefined;
    }
    return parseTimestampValue(
      value,
      ctx,
      'La fecha de expiración',
      MIN_UNLOCK_YEAR,
      MAX_EXPIRES_YEAR
    );
  });

const unlockAtWithDefaultSchema = optionalUnlockAtSchema.transform(
  (value) => value ?? DEFAULT_UNLOCK_MS
);

const titleSchema = z
  .string({ error: 'Tu nombre es requerido.' })
  .transform(sanitizeText)
  .pipe(
    z
      .string()
      .min(2, 'Escribe tu nombre (al menos 2 caracteres).')
      .max(
        MAX_TITLE_LENGTH,
        `Tu nombre no puede superar ${MAX_TITLE_LENGTH} caracteres.`
      )
  );

const senderNameSchema = z
  .string()
  .transform(sanitizeText)
  .pipe(
    z
      .string()
      .max(
        MAX_SENDER_LENGTH,
        `El nombre no puede superar ${MAX_SENDER_LENGTH} caracteres.`
      )
  );

const messageSchema = z
  .string({ error: 'El mensaje es requerido.' })
  .transform(sanitizeText)
  .pipe(
    z
      .string()
      .min(1, 'Escribe un mensaje para tu tarjeta.')
      .max(
        MAX_MESSAGE_LENGTH,
        `El mensaje no puede superar ${MAX_MESSAGE_LENGTH} caracteres.`
      )
  );

export const ownerPasswordSchema = z
  .string({ error: 'La clave privada es requerida.' })
  .transform((v) => v.trim())
  .pipe(
    z
      .string()
      .min(
        MIN_OWNER_PASSWORD_LENGTH,
        `La clave privada debe tener al menos ${MIN_OWNER_PASSWORD_LENGTH} caracteres.`
      )
      .max(
        MAX_OWNER_PASSWORD_LENGTH,
        'La clave privada es demasiado larga.'
      )
  );

export const slugLookupSchema = z
  .string({ error: 'El identificador del mural es requerido.' })
  .trim()
  .toLowerCase()
  .regex(SLUG_LOOKUP_REGEX, 'Identificador de mural inválido.');

export const slugSchema = z
  .string({ error: 'El identificador del mural es requerido.' })
  .trim()
  .toLowerCase()
  .regex(
    SLUG_REGEX,
    'El slug debe tener entre 4 y 80 caracteres (a-z, 0-9 o guiones).'
  )
  .refine((val) => !RESERVED_SLUGS.has(val), {
    message: 'Ese slug está reservado por el sistema.',
  });

const optionalCustomSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .transform((value, ctx): string | undefined => {
    if (!value) {
      return undefined;
    }
    if (!SLUG_REGEX.test(value)) {
      ctx.addIssue({
        code: 'custom',
        message:
          'El slug debe tener entre 4 y 80 caracteres (a-z, 0-9 o guiones).',
      });
      return z.NEVER;
    }
    if (RESERVED_SLUGS.has(value)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Ese slug está reservado por el sistema.',
      });
      return z.NEVER;
    }
    return value;
  });

export const cardIdSchema = z
  .string({ error: 'El identificador de la tarjeta es requerido.' })
  .trim()
  .min(1, 'Identificador de tarjeta inválido.')
  .max(100, 'Identificador de tarjeta inválido.');

export const createBoardSchema = z.object({
  title: titleSchema,
  theme: z.enum(BOARD_THEMES).default('gold-night'),
  ownerPassword: ownerPasswordSchema,
});

export const createCardSchema = z.object({
  slug: slugLookupSchema,
  senderName: senderNameSchema.optional(),
  message: messageSchema,
  style: z.enum(CARD_STYLES).default('classic'),
  website: z.string().optional(),
});

export const patchCardSchema = z.object({
  isHidden: z.boolean().optional(),
});

export const adminLoginSchema = z.object({
  username: z
    .string({ error: 'Usuario requerido.' })
    .trim()
    .min(1, 'Usuario requerido.'),
  password: z
    .string({ error: 'Clave requerida.' })
    .min(1, 'Clave requerida.'),
});

export const adminCreateBoardSchema = z.object({
  title: titleSchema,
  theme: z.enum(BOARD_THEMES).default('gold-night'),
  ownerPassword: ownerPasswordSchema,
  slug: optionalCustomSlugSchema,
  unlockAt: unlockAtWithDefaultSchema,
});

export const adminUpdateBoardSchema = z.object({
  title: titleSchema.optional(),
  slug: slugSchema.optional(),
  theme: z.enum(BOARD_THEMES).optional(),
  unlockAt: optionalUnlockAtSchema,
  expiresAt: optionalExpiresAtSchema,
  ownerPassword: ownerPasswordSchema.optional(),
});

export const adminCreateCardSchema = z.object({
  boardId: z
    .string({ error: 'El identificador del mural es requerido.' })
    .trim()
    .min(1, 'El identificador del mural es requerido.'),
  senderName: senderNameSchema.optional(),
  message: messageSchema,
  style: z.enum(CARD_STYLES).default('classic'),
  isHidden: z.boolean().default(false),
});

export const adminUpdateCardSchema = z.object({
  senderName: z.union([senderNameSchema, z.null()]).optional(),
  message: messageSchema.optional(),
  style: z.enum(CARD_STYLES).optional(),
  isHidden: z.boolean().optional(),
});

export const adminPurgeSchema = z.object({
  mode: z.enum(['expired', 'rate_limits', 'all']),
  confirm: z.string().optional(),
});

export const adminModerationActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('enable_all_filters'),
  }),
  z.object({
    action: z.literal('set_global_enabled'),
    enabled: z.boolean(),
  }),
  z.object({
    action: z.literal('toggle_term'),
    termId: z.string().trim().min(1).max(80),
    enabled: z.boolean(),
  }),
  z.object({
    action: z.literal('toggle_card_override'),
    cardId: cardIdSchema,
    matchKey: z.string().trim().min(1).max(120),
    disabled: z.boolean(),
  }),
  z.object({
    action: z.literal('add_custom_term'),
    term: z
      .string({ error: 'Escribe la palabra o frase a filtrar.' })
      .transform(sanitizeText)
      .pipe(
        z
          .string()
          .min(2, 'La palabra o frase debe tener al menos 2 caracteres.')
          .max(48, 'La palabra o frase no puede superar 48 caracteres.')
      ),
  }),
  z.object({
    action: z.literal('remove_custom_term'),
    termId: z.string().trim().min(1).max(80),
  }),
]);

export type CreateBoardInput = z.infer<typeof createBoardSchema>;
export type CreateCardInput = z.infer<typeof createCardSchema>;
export type PatchCardInput = z.infer<typeof patchCardSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type AdminCreateBoardInput = z.infer<typeof adminCreateBoardSchema>;
export type AdminUpdateBoardInput = z.infer<typeof adminUpdateBoardSchema>;
export type AdminCreateCardInput = z.infer<typeof adminCreateCardSchema>;
export type AdminUpdateCardInput = z.infer<typeof adminUpdateCardSchema>;
export type AdminPurgeInput = z.infer<typeof adminPurgeSchema>;
export type AdminModerationActionInput = z.infer<
  typeof adminModerationActionSchema
>;
