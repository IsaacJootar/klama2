import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// PBKDF2 password hashing (matches src/lib/password.ts).
function toHex(b) {
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" },
    key,
    256,
  );
  return `${toHex(salt)}:${toHex(new Uint8Array(bits))}`;
}

function today(hour = 12) {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return d;
}
function addDays(n, hour = 12) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function reset() {
  // Delete in FK-safe order so the seed is re-runnable.
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.reservation.deleteMany();
  await prisma.room.deleteMany();
  await prisma.roomType.deleteMany();
  await prisma.menuItem.deleteMany();
  await prisma.cashierShift.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.guest.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  await reset();

  // --- Staff --- (all seeded with the dev password "changeme")
  const devPassword = await hashPassword("changeme");
  const cashier = await prisma.user.create({
    data: {
      name: "Front Desk",
      email: "desk@hotel.local",
      role: "receptionist",
      password: devPassword,
    },
  });
  await prisma.user.create({
    data: {
      name: "Hotel Manager",
      email: "manager@hotel.local",
      role: "manager",
      password: devPassword,
    },
  });
  await prisma.user.create({
    data: {
      name: "Housekeeping",
      email: "housekeeping@hotel.local",
      role: "housekeeping",
      password: devPassword,
    },
  });

  // --- Room types ---
  const standard = await prisma.roomType.create({
    data: { name: "Standard", baseRate: 35000, capacity: 2 },
  });
  const deluxe = await prisma.roomType.create({
    data: { name: "Deluxe", baseRate: 55000, capacity: 2 },
  });
  const suite = await prisma.roomType.create({
    data: { name: "Suite", baseRate: 90000, capacity: 4 },
  });

  // --- Rooms ---
  const roomDefs = [
    { number: "101", type: standard, status: "occupied" },
    { number: "102", type: standard, status: "ready" },
    { number: "103", type: standard, status: "dirty" },
    { number: "104", type: standard, status: "ready" },
    { number: "201", type: deluxe, status: "occupied" },
    { number: "202", type: deluxe, status: "ready" },
    { number: "203", type: deluxe, status: "cleaning" },
    { number: "301", type: suite, status: "ready" },
    { number: "302", type: suite, status: "out_of_service" },
  ];
  const rooms = {};
  for (const r of roomDefs) {
    rooms[r.number] = await prisma.room.create({
      data: { number: r.number, roomTypeId: r.type.id, status: r.status },
    });
  }

  // --- Menu ---
  await prisma.menuItem.createMany({
    data: [
      { name: "Jollof Rice & Chicken", category: "food", price: 6500 },
      { name: "Fried Rice & Beef", category: "food", price: 6500 },
      { name: "Pepper Soup", category: "food", price: 5000 },
      { name: "Pounded Yam & Egusi", category: "food", price: 7000 },
      { name: "Bottled Water", category: "drinks", price: 800 },
      { name: "Soft Drink", category: "drinks", price: 1200 },
      { name: "Chapman", category: "drinks", price: 2500 },
      { name: "Beer (33cl)", category: "bar", price: 2000 },
    ],
  });

  // --- Guests ---
  const amaka = await prisma.guest.create({ data: { name: "Amaka Obi", phone: "08030000001" } });
  const tunde = await prisma.guest.create({ data: { name: "Tunde Bello", phone: "08030000002" } });
  const chidi = await prisma.guest.create({ data: { name: "Chidi Eze", phone: "08030000003" } });
  const ngozi = await prisma.guest.create({ data: { name: "Ngozi Umeh", phone: "08030000004" } });

  // --- Reservation 1: checking out today (in house), partially paid ---
  const res1 = await prisma.reservation.create({
    data: {
      guestId: amaka.id,
      roomId: rooms["101"].id,
      checkIn: addDays(-1, 14),
      checkOut: today(11),
      status: "checked_in",
      channel: "front_desk",
    },
  });
  const inv1 = await prisma.invoice.create({
    data: {
      reservationId: res1.id,
      guestId: amaka.id,
      status: "open",
      items: {
        create: [
          { source: "room", description: "Standard room — 1 night", amount: 35000 },
          { source: "restaurant", description: "Jollof Rice & Chicken x1", amount: 6500 },
          { source: "restaurant", description: "Soft Drink x2", amount: 2400 },
        ],
      },
    },
  });
  await prisma.payment.create({
    data: { invoiceId: inv1.id, amount: 35000, method: "transfer", userId: cashier.id, paidAt: addDays(-1, 15) },
  });

  // --- Reservation 2: arriving today ---
  await prisma.reservation.create({
    data: {
      guestId: tunde.id,
      roomId: rooms["202"].id,
      checkIn: today(14),
      checkOut: addDays(2, 11),
      status: "booked",
      channel: "online",
    },
  });

  // --- Reservation 3: arriving today ---
  await prisma.reservation.create({
    data: {
      guestId: chidi.id,
      roomId: rooms["102"].id,
      checkIn: today(15),
      checkOut: addDays(1, 11),
      status: "booked",
      channel: "phone",
    },
  });

  // --- Reservation 4: in house, not leaving today, fully paid ---
  const res4 = await prisma.reservation.create({
    data: {
      guestId: ngozi.id,
      roomId: rooms["201"].id,
      checkIn: addDays(-2, 14),
      checkOut: addDays(1, 11),
      status: "checked_in",
      channel: "front_desk",
    },
  });
  const inv4 = await prisma.invoice.create({
    data: {
      reservationId: res4.id,
      guestId: ngozi.id,
      status: "open",
      items: { create: [{ source: "room", description: "Deluxe room — 3 nights", amount: 165000 }] },
    },
  });
  // A payment received *today* (counts toward today's takings).
  await prisma.payment.create({
    data: { invoiceId: inv4.id, amount: 165000, method: "paystack", reference: "PSK-SEED-01", userId: cashier.id, paidAt: today(9) },
  });

  // --- An expense ---
  await prisma.expense.create({
    data: { category: "Supplies", description: "Housekeeping consumables", amount: 18000, vendor: "MarketMart" },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
