import 'dotenv/config';
import { PrismaClient, UserRole } from '../src/generated/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const REVIEWER_HOUSE = {
  houseNumber: 'DEMO-MIDTRANS',
  ownerName: 'Reviewer Midtrans (Demo)',
  qrToken: 'qr-demo-midtrans',
  activeBalance: 50000,
  pgBalance: 0,
  cashBalance: 50000,
  dailyRate: 1000,
};

const REVIEWER_WARGA = {
  name: 'Warga Demo (Midtrans Reviewer)',
  phone: '089900000001',
  role: UserRole.WARGA,
};

const REVIEWER_BENDAHARA = {
  name: 'Bendahara Demo (Midtrans Reviewer)',
  phone: '089900000002',
  role: UserRole.BENDAHARA,
};

const DEMO_PASSWORD = process.env.MIDTRANS_DEMO_PASSWORD || 'MidtransDemo2026!';

async function seedReviewer() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const house = await prisma.house.upsert({
    where: { houseNumber: REVIEWER_HOUSE.houseNumber },
    update: {},
    create: REVIEWER_HOUSE,
  });

  await prisma.user.upsert({
    where: { phone: REVIEWER_WARGA.phone },
    update: { passwordHash, houseId: house.id },
    create: {
      ...REVIEWER_WARGA,
      passwordHash,
      houseId: house.id,
    },
  });

  await prisma.user.upsert({
    where: { phone: REVIEWER_BENDAHARA.phone },
    update: { passwordHash },
    create: {
      ...REVIEWER_BENDAHARA,
      passwordHash,
    },
  });

  console.log('Akun dummy reviewer Midtrans berhasil dibuat/diperbarui:');
  console.log(`- Warga     : ${REVIEWER_WARGA.phone} / ${DEMO_PASSWORD}`);
  console.log(`- Bendahara : ${REVIEWER_BENDAHARA.phone} / ${DEMO_PASSWORD}`);
}

async function cleanupReviewer() {
  await prisma.user.deleteMany({
    where: {
      phone: { in: [REVIEWER_WARGA.phone, REVIEWER_BENDAHARA.phone] },
    },
  });

  await prisma.house.deleteMany({
    where: { houseNumber: REVIEWER_HOUSE.houseNumber },
  });

  console.log('Akun dummy reviewer Midtrans dan rumah demo berhasil dihapus.');
}

async function main() {
  const isCleanup = process.argv.includes('--cleanup');
  if (isCleanup) {
    await cleanupReviewer();
  } else {
    await seedReviewer();
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
