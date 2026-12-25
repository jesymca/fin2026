import { z } from 'zod';
import {
  DEFAULT_UNLOCK_MS,
  MAX_MESSAGE_LENGTH,
  MAX_SENDER_LENGTH,
  MAX_TITLE_LENGTH,
} from './constants';
import { BOARD_THEMES, CARD_STYLES } from './types';

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const ISO_DATE_PREFIX_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export const SLUG_REGEX = /^[a-z0-9-]{3,80}$/;
const MIN_UNLOCK_YEAR = 2025;
const MAX_UNLOCK_YEAR = 2035;

export function sanitizeText(value: string): string {
  return value.replace(/\r\n?/g, '\n').replace(CONTROL_CHARS_REGEX, '').trim();
}

export function getFirstZodError(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Datos de entrada inválidos.';
}

export const slugSchema = z
  .string({ error: 'El identificador del mural es requerido.' })
  .trim()
  .regex(SLUG_REGEX, 'Identificador de mural inválido.');

export const cardIdSchema = z
  .string({ error: 'El identificador de la tarjeta es requerido.' })
  .trim()
  .min(1, 'Identificador de tarjeta inválido.')
  .max(100, 'Identificador de tarjeta inválido.');

const unlockAtSchema = z
  .union([z.number(), z.string()])
  .optional()
  .transform((value, ctx): number => {
    if (value === undefined) {
      return DEFAULT_UNLOCK_MS;
    }

    let ms: number;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) {
        ctx.addIssue({
          code: 'custom',
          message: 'La fecha de apertura no es un número válido.',
        });
        return z.NEVER;
      }
      ms = Math.trunc(value);
    } else {
      const trimmed = value.trim();
      if (!trimmed || !ISO_DATE_PREFIX_REGEX.test(trimmed)) {
        ctx.addIssue({
          code: 'custom',
          message: 'La fecha de apertura debe tener un formato ISO válido.',
        });
        return z.NEVER;
      }
      const parsed = Date.parse(trimmed);
      if (Number.isNaN(parsed)) {
        ctx.addIssue({
          code: 'custom',
          message: 'La fecha de apertura no es válida.',
        });
        return z.NEVER;
      }
      ms = Math.trunc(parsed);
    }

    const year = new Date(ms).getUTCFullYear();
    if (
      !Number.isFinite(year) ||
      year < MIN_UNLOCK_YEAR ||
      year > MAX_UNLOCK_YEAR
    ) {
      ctx.addIssue({
        code: 'custom',
        message: `La fecha de apertura debe estar entre ${MIN_UNLOCK_YEAR} y ${MAX_UNLOCK_YEAR}.`,
      });
      return z.NEVER;
    }

    return ms;
  });

export const createBoardSchema = z.object({
  title: z
    .string({ error: 'El título del mural es requerido.' })
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(2, 'El título debe tener al menos 2 caracteres.')
        .max(
          MAX_TITLE_LENGTH,
          `El título no puede superar ${MAX_TITLE_LENGTH} caracteres.`
        )
    ),
  theme: z.enum(BOARD_THEMES).default('gold-night'),
  unlockAt: unlockAtSchema,
});

export const createCardSchema = z.object({
  slug: slugSchema,
  senderName: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .max(
          MAX_SENDER_LENGTH,
          `El nombre no puede superar ${MAX_SENDER_LENGTH} caracteres.`
        )
    )
    .optional(),
  message: z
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
    ),
  style: z.enum(CARD_STYLES).default('classic'),
  website: z.string().optional(),
});

export const patchCardSchema = z.object({
  isHidden: z.boolean().optional(),
});

export type CreateBoardInput = z.infer<typeof createBoardSchema>;
export type CreateCardInput = z.infer<typeof createCardSchema>;
export type PatchCardInput = z.infer<typeof patchCardSchema>;
