import { z } from 'zod';
import { Prisma } from '@/generated/prisma';

export const MIN_QRIS_TOPUP_AMOUNT = 1_000;
export const MAX_TOPUP_AMOUNT = 10_000_000;
export const MIN_DAILY_RATE = 500;
export const MAX_DAILY_RATE = 100_000;
export const MAX_EXPENSE_AMOUNT = 50_000_000;
export const MAX_PAYOUT_AMOUNT = 50_000_000;
export const MAX_TEXT_LENGTH = 200;

export function normalizePhone(raw: string): string {
  let cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (cleaned.startsWith('+62')) {
    cleaned = '0' + cleaned.slice(3);
  } else if (cleaned.startsWith('62') && cleaned.length >= 10) {
    cleaned = '0' + cleaned.slice(2);
  }
  return cleaned;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform((val) => normalizePhone(val))
  .refine((val) => /^08\d{8,13}$/.test(val), {
    message: 'Format nomor HP tidak valid (contoh: 0812xxxxxxxx).',
  });

export const idempotencyKeySchema = z
  .string()
  .trim()
  .min(8, 'Idempotency key minimal 8 karakter.')
  .max(128, 'Idempotency key maksimal 128 karakter.')
  .regex(/^[a-zA-Z0-9_-]+$/, 'Format idempotency key tidak valid.')
  .optional();

const intAmountField = <T extends z.ZodType<number>>(schema: T) =>
  z.preprocess((val) => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const cleaned = val.trim();
      if (!cleaned) return NaN;
      return Number(cleaned);
    }
    return val;
  }, schema);

export const cashTopupSchema = z.object({
  houseId: z.string().trim().min(1, 'Rumah warga wajib dipilih.'),
  amount: intAmountField(
    z
      .number({ error: 'Nominal setoran harus bilangan bulat.' })
      .int('Nominal setoran harus bilangan bulat.')
      .min(1, 'Nominal setoran harus lebih dari 0.')
      .max(
        MAX_TOPUP_AMOUNT,
        `Nominal setoran maksimal Rp ${MAX_TOPUP_AMOUNT.toLocaleString('id-ID')}.`
      )
  ),
  idempotencyKey: idempotencyKeySchema,
});

export const qrisTopupSchema = z.object({
  amount: intAmountField(
    z
      .number({ error: 'Nominal top-up harus bilangan bulat.' })
      .int('Nominal top-up harus bilangan bulat.')
      .min(
        MIN_QRIS_TOPUP_AMOUNT,
        `Nominal top-up minimal Rp ${MIN_QRIS_TOPUP_AMOUNT.toLocaleString('id-ID')}.`
      )
      .max(
        MAX_TOPUP_AMOUNT,
        `Nominal top-up maksimal Rp ${MAX_TOPUP_AMOUNT.toLocaleString('id-ID')}.`
      )
      .refine((val) => val % 500 === 0, {
        message: 'Nominal top-up harus kelipatan Rp 500.',
      })
  ),
  idempotencyKey: idempotencyKeySchema,
});

export const dailyRateSchema = z.object({
  dailyRate: intAmountField(
    z
      .number({ error: 'Tarif harian harus bilangan bulat.' })
      .int('Tarif harian harus bilangan bulat.')
      .min(
        MIN_DAILY_RATE,
        `Tarif per malam minimal Rp ${MIN_DAILY_RATE.toLocaleString('id-ID')}.`
      )
      .max(
        MAX_DAILY_RATE,
        `Tarif per malam maksimal Rp ${MAX_DAILY_RATE.toLocaleString('id-ID')}.`
      )
      .refine((val) => val % 500 === 0, {
        message: 'Tarif per malam harus kelipatan Rp 500.',
      })
  ),
});

export const createHouseSchema = z.object({
  houseNumber: z
    .string()
    .trim()
    .min(1, 'Nomor rumah wajib diisi.')
    .max(30, 'Nomor rumah maksimal 30 karakter.'),
  ownerName: z
    .string()
    .trim()
    .min(1, 'Nama pemilik wajib diisi.')
    .max(100, 'Nama pemilik maksimal 100 karakter.'),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val ? normalizePhone(val) : ''))
    .refine((val) => !val || /^08\d{8,13}$/.test(val), {
      message: 'Format nomor HP tidak valid (contoh: 0812xxxxxxxx).',
    }),
  pin: z
    .string()
    .trim()
    .optional()
    .transform((val) => val || '123456')
    .refine((val) => val.length >= 6 && val.length <= 64, {
      message: 'PIN awal minimal 6 karakter.',
    }),
});

export const updateHouseSchema = z.object({
  houseNumber: z.string().trim().min(1).max(30).optional(),
  ownerName: z.string().trim().min(1).max(100).optional(),
  dailyRate: dailyRateSchema.shape.dailyRate.optional(),
  isActive: z.boolean().optional(),
});

export const createUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Nama lengkap wajib diisi.')
      .max(100, 'Nama maksimal 100 karakter.'),
    phone: phoneSchema,
    role: z
      .string()
      .trim()
      .transform((val) => val.toUpperCase())
      .pipe(z.enum(['WARGA', 'BENDAHARA'], { error: 'Role tidak valid.' })),
    houseId: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((val) => val || null),
    pin: z
      .string()
      .trim()
      .optional()
      .transform((val) => val || '123456')
      .refine((val) => val.length >= 6 && val.length <= 64, {
        message: 'PIN/Password awal minimal 6 karakter.',
      }),
  })
  .refine((data) => data.role !== 'WARGA' || Boolean(data.houseId), {
    message: 'Akun Warga wajib dihubungkan ke Rumah.',
    path: ['houseId'],
  });

export const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  phone: phoneSchema.optional(),
  role: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(z.enum(['WARGA', 'BENDAHARA']))
    .optional(),
  houseId: z.string().trim().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const patrolHoursSchema = z.object({
  startHour: intAmountField(
    z.number({ error: 'Jam mulai tidak valid.' }).int().min(0).max(23)
  ),
  endHour: intAmountField(
    z.number({ error: 'Jam selesai tidak valid.' }).int().min(0).max(23)
  ),
});

export const voidReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Alasan pembatalan minimal 3 karakter.')
    .max(MAX_TEXT_LENGTH, `Alasan maksimal ${MAX_TEXT_LENGTH} karakter.`),
});

export const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1, 'PIN/Password wajib diisi.'),
});

export const setupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nama lengkap wajib diisi.')
    .max(100, 'Nama maksimal 100 karakter.'),
  phone: phoneSchema,
  password: z
    .string()
    .trim()
    .min(6, 'PIN / Password minimal 6 karakter.')
    .max(64, 'PIN / Password maksimal 64 karakter.'),
});

export const scheduleCreateSchema = z.object({
  dayOfWeek: intAmountField(
    z
      .number({ error: 'Hari ronda tidak valid.' })
      .int('Hari ronda tidak valid.')
      .min(0, 'Hari ronda tidak valid (0 = Ahad s/d 6 = Sabtu).')
      .max(6, 'Hari ronda tidak valid (0 = Ahad s/d 6 = Sabtu).')
  ),
  userIds: z
    .array(z.string().trim().min(1))
    .min(1, 'Pilih minimal satu warga / petugas piket.'),
});

export const payoutCreateSchema = z.object({
  amount: intAmountField(
    z
      .number({ error: 'Nominal payout harus bilangan bulat.' })
      .int('Nominal payout harus bilangan bulat.')
      .min(1, 'Nominal payout harus lebih dari 0.')
      .max(
        MAX_PAYOUT_AMOUNT,
        `Nominal payout maksimal Rp ${MAX_PAYOUT_AMOUNT.toLocaleString('id-ID')}.`
      )
  ),
  bankName: z
    .string()
    .trim()
    .min(2, 'Nama bank tujuan wajib diisi.')
    .max(60, 'Nama bank maksimal 60 karakter.'),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{5,30}$/, 'Nomor rekening harus berupa 5–30 digit angka.'),
  accountHolder: z
    .string()
    .trim()
    .min(2, 'Nama pemilik rekening wajib diisi.')
    .max(100, 'Nama pemilik rekening maksimal 100 karakter.'),
  notes: z.string().trim().max(MAX_TEXT_LENGTH).optional(),
});

export const payoutTransitionSchema = z.object({
  status: z.enum(['PROCESSING', 'SETTLED', 'FAILED'], {
    error: 'Status payout tidak valid.',
  }),
  notes: z.string().trim().max(MAX_TEXT_LENGTH).optional(),
  failureReason: z.string().trim().max(MAX_TEXT_LENGTH).optional(),
});

export function getFirstZodError(error: z.ZodError): string {
  return error.issues[0]?.message || 'Input tidak valid.';
}

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export function isNotFoundError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}
