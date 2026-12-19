import 'dotenv/config';
import { PrismaClient, UserRole } from '../src/generated/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const defaultPasswordHash = await bcrypt.hash('123456', 10);

  // 1. Default App Settings (Jam Ronda WIB)
  await prisma.appSetting.upsert({
    where: { key: 'patrol_start_hour' },
    update: {},
    create: { key: 'patrol_start_hour', value: '22' },
  });
  await prisma.appSetting.upsert({
    where: { key: 'patrol_end_hour' },
    update: {},
    create: { key: 'patrol_end_hour', value: '4' },
  });

  // 2. Akun Bendahara
  await prisma.user.upsert({
    where: { phone: '081111111111' },
    update: {},
    create: {
      name: 'Budi Santoso (Bendahara)',
      phone: '081111111111',
      passwordHash: defaultPasswordHash,
      role: UserRole.BENDAHARA,
    },
  });

  // 3. Akun Warga Tambahan (contoh petugas ronda terjadwal — tidak ada role RONDA khusus)
  await prisma.user.upsert({
    where: { phone: '082222222222' },
    update: {},
    create: {
      name: 'Pak Slamet (Warga)',
      phone: '082222222222',
      passwordHash: defaultPasswordHash,
      role: UserRole.WARGA,
    },
  });

  // 4. 5 Rumah Warga + Akun Warga
  const housesData = [
    { houseNumber: 'A-01', ownerName: 'Keluarga Andi', phone: '081200000001', qrToken: 'qr-house-a01', activeBalance: 5000, dailyRate: 1000 },
    { houseNumber: 'A-02', ownerName: 'Keluarga Siti', phone: '081200000002', qrToken: 'qr-house-a02', activeBalance: 3000, dailyRate: 1000 },
    { houseNumber: 'A-03', ownerName: 'Keluarga Joko', phone: '081200000003', qrToken: 'qr-house-a03', activeBalance: 10000, dailyRate: 2000 },
    { houseNumber: 'B-01', ownerName: 'Keluarga Rina', phone: '081200000004', qrToken: 'qr-house-b01', activeBalance: 0, dailyRate: 1000 },
    { houseNumber: 'B-02', ownerName: 'Keluarga Hendra', phone: '081200000005', qrToken: 'qr-house-b02', activeBalance: 2000, dailyRate: 500 },
  ];

  for (const h of housesData) {
    const house = await prisma.house.upsert({
      where: { houseNumber: h.houseNumber },
      update: {},
      create: {
        houseNumber: h.houseNumber,
        ownerName: h.ownerName,
        qrToken: h.qrToken,
        activeBalance: h.activeBalance,
        pgBalance: 0,
        cashBalance: h.activeBalance,
        dailyRate: h.dailyRate,
      },
    });

    await prisma.user.upsert({
      where: { phone: h.phone },
      update: {},
      create: {
        name: h.ownerName,
        phone: h.phone,
        passwordHash: defaultPasswordHash,
        role: UserRole.WARGA,
        houseId: house.id,
      },
    });
  }

  console.log('Seed data KasWarga berhasil dijalankan.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
