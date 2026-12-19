import { NextResponse } from 'next/server';
import { LedgerType, Prisma, UserRole } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getKasSummary } from '@/lib/ledger';

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function getMonthKeyWib(date: Date): { key: string; label: string } {
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const year = wib.getUTCFullYear();
  const monthIdx = wib.getUTCMonth();
  const key = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const label = `${MONTH_NAMES_ID[monthIdx]} ${year}`;
  return { key, label };
}

function escapeCsvCell(value: string | number | boolean | null): string {
  const str = value === null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const format = searchParams.get('format');
  const fromParam = searchParams.get('from');
  const toParam = searchParams.get('to');
  const isBendahara = session.role === UserRole.BENDAHARA;
  const view = searchParams.get('view') || (isBendahara ? 'full' : 'public');

  const summary = await getKasSummary(prisma);

  // Tampilan ringkas Warga (Opsi B):
  // - Pemasukan (IN_JIMPITAN) diringkas per bulan
  // - Pengeluaran yang dicentang isPublic tampil satu per satu
  // - Pengeluaran internal (isPublic=false) & PG_FEE dirangkum per bulan agar saldo tetap cocok
  if (view === 'public' || !isBendahara) {
    const allEntries = await prisma.kasLedger.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1000,
      include: {
        recordedBy: { select: { name: true } },
      },
    });

    const monthlyIncome = new Map<string, { label: string; amount: number; sortDate: string }>();
    const monthlyOtherOut = new Map<string, { label: string; amount: number; sortDate: string }>();
    const publicOutRows: Array<{
      id: string;
      type: LedgerType;
      sourceBucket: 'DIGITAL_PG' | 'CASH_HAND';
      amount: number;
      description: string;
      receiptUrl: string | null;
      isPublic: boolean;
      recordedByName: string;
      createdAt: string;
    }> = [];

    for (const e of allEntries) {
      const { key, label } = getMonthKeyWib(e.createdAt);
      const iso = e.createdAt.toISOString();

      if (e.type === LedgerType.IN_JIMPITAN) {
        const cur = monthlyIncome.get(key) ?? { label, amount: 0, sortDate: iso };
        cur.amount += e.amount;
        if (iso > cur.sortDate) cur.sortDate = iso;
        monthlyIncome.set(key, cur);
        continue;
      }

      if (e.isPublic && !e.voidedAt) {
        publicOutRows.push({
          id: e.id,
          type: e.type,
          sourceBucket: e.sourceBucket,
          amount: e.amount,
          description: e.description,
          receiptUrl: e.receiptUrl,
          isPublic: true,
          recordedByName: e.recordedBy.name,
          createdAt: iso,
        });
      } else {
        const cur = monthlyOtherOut.get(key) ?? { label, amount: 0, sortDate: iso };
        cur.amount += e.amount;
        if (iso > cur.sortDate) cur.sortDate = iso;
        monthlyOtherOut.set(key, cur);
      }
    }

    const combined = [
      ...Array.from(monthlyIncome.entries()).map(([key, v]) => ({
        id: `inc-${key}`,
        type: 'IN_JIMPITAN' as const,
        sourceBucket: 'DIGITAL_PG' as const,
        amount: v.amount,
        description: `Jimpitan ${v.label}`,
        receiptUrl: null,
        isPublic: true,
        recordedByName: 'Rekap Bulanan',
        createdAt: v.sortDate,
      })),
      ...publicOutRows,
      ...Array.from(monthlyOtherOut.entries()).map(([key, v]) => ({
        id: `other-${key}`,
        type: 'OUT_EXPENSE' as const,
        sourceBucket: 'CASH_HAND' as const,
        amount: v.amount,
        description: `Operasional lainnya (${v.label})`,
        receiptUrl: null,
        isPublic: false,
        recordedByName: 'Rekap Bulanan',
        createdAt: v.sortDate,
      })),
    ].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

    return NextResponse.json({
      summary,
      view: 'public',
      entries: combined,
      pagination: { page: 1, limit: combined.length, total: combined.length, totalPages: 1 },
    });
  }

  // Tampilan penuh Bendahara (filter tanggal, pagination, & ekspor CSV)
  const where: Prisma.KasLedgerWhereInput = {};
  if (fromParam || toParam) {
    where.createdAt = {};
    if (fromParam) {
      const fromDate = new Date(`${fromParam}T00:00:00+07:00`);
      if (!Number.isNaN(fromDate.getTime())) where.createdAt.gte = fromDate;
    }
    if (toParam) {
      const toDate = new Date(`${toParam}T23:59:59.999+07:00`);
      if (!Number.isNaN(toDate.getTime())) where.createdAt.lte = toDate;
    }
  }

  if (format === 'csv') {
    const rows = await prisma.kasLedger.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 5000,
      include: { recordedBy: { select: { name: true } } },
    });

    const header = [
      'Tanggal',
      'Jenis',
      'Bucket',
      'Nominal',
      'Keterangan',
      'Tampil ke Warga',
      'Dicatat Oleh',
      'Dibatalkan',
    ].join(',');
    const lines = rows.map((r) =>
      [
        escapeCsvCell(r.createdAt.toISOString()),
        escapeCsvCell(r.type),
        escapeCsvCell(r.sourceBucket),
        escapeCsvCell(r.amount),
        escapeCsvCell(r.description),
        escapeCsvCell(r.isPublic ? 'Ya' : 'Tidak'),
        escapeCsvCell(r.recordedBy.name),
        escapeCsvCell(r.voidedAt ? r.voidReason || 'Ya' : 'Tidak'),
      ].join(',')
    );

    return new NextResponse([header, ...lines].join('\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="buku-kas-kaswarga.csv"',
      },
    });
  }

  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const limit = Math.min(
    100,
    Math.max(10, Number.parseInt(searchParams.get('limit') ?? '30', 10) || 30)
  );
  const skip = (page - 1) * limit;

  const [total, entries] = await Promise.all([
    prisma.kasLedger.count({ where }),
    prisma.kasLedger.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        recordedBy: { select: { name: true } },
      },
    }),
  ]);

  return NextResponse.json({
    summary,
    view: 'full',
    entries: entries.map((e) => ({
      id: e.id,
      type: e.type,
      sourceBucket: e.sourceBucket,
      amount: e.amount,
      description: e.description,
      receiptUrl: e.receiptUrl,
      isPublic: e.isPublic,
      voidedAt: e.voidedAt ? e.voidedAt.toISOString() : null,
      voidReason: e.voidReason,
      recordedByName: e.recordedBy.name,
      createdAt: e.createdAt.toISOString(),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
