import "dotenv/config";
import { prisma } from "../db/prisma.js";

const PORT = process.env.PORT || 4000;
const BASE_URL = `http://localhost:${PORT}`;
const CONCURRENT_REQUESTS = 50;

async function main() {
  const show = await prisma.show.findFirst();
  if (!show) {
    console.error("No show found. Run: npx tsx src/db/seed.ts");
    process.exit(1);
  }

  const seat = await prisma.seat.findFirst({
    where: { showId: show.id, status: "AVAILABLE" },
    orderBy: { id: "asc" },
  });

  if (!seat) {
    console.error("No AVAILABLE seats left to test. Reset seats in DB first.");
    process.exit(1);
  }

  console.log(
    `Firing ${CONCURRENT_REQUESTS} concurrent confirm requests for seat ${seat.seatNumber} (id=${seat.id})...`
  );

  const requests = Array.from({ length: CONCURRENT_REQUESTS }, (_, idx) =>
    fetch(`${BASE_URL}/api/bookings/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        showId: show.id,
        seatIds: [seat.id],
        sessionId: `stress-user-${idx + 1}`,
      }),
    }).then(async (res) => ({
      status: res.status,
      body: await res.json().catch(() => null),
    }))
  );

  const results = await Promise.all(requests);

  const succeeded = results.filter((r) => r.status >= 200 && r.status < 300);
  const conflicts = results.filter((r) => r.status === 409);
  const others = results.filter(
    (r) => !(r.status >= 200 && r.status < 300) && r.status !== 409
  );

  const dbBookingCount = await prisma.bookingSeat.count({
    where: { seatId: seat.id },
  });

  console.log("\n--- Stress Test Results ---");
  console.log(`Total Requests : ${CONCURRENT_REQUESTS}`);
  console.log(`Succeeded (2xx): ${succeeded.length}`);
  console.log(`Rejected (409) : ${conflicts.length}`);
  console.log(`Other Statuses : ${others.length}`);
  console.log(`DB BookingSeat rows for seat ${seat.seatNumber}: ${dbBookingCount}`);

  if (dbBookingCount > 1) {
    console.log(
      `\n[BUG REPRODUCED] Seat ${seat.seatNumber} was DOUBLE-BOOKED ${dbBookingCount} times!`
    );
  } else if (dbBookingCount === 1) {
    console.log(
      `\n[PASS] Seat ${seat.seatNumber} booked exactly once (0 double-bookings).`
    );
  } else {
    console.log(`\n[WARN] Seat ${seat.seatNumber} has 0 bookings.`);
  }
}

main()
  .catch((err) => {
    console.error("Stress test failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
