import { prisma } from "./prisma.js";

const ROWS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
const COLS = 10;

async function main() {
  const existingShow = await prisma.show.findFirst({
    include: { _count: { select: { seats: true } } },
  });

  if (existingShow) {
    console.log(
      `Show already exists: id=${existingShow.id} ("${existingShow.movieTitle}") with ${existingShow._count.seats} seats.`
    );
    return;
  }

  const seatsData: { seatNumber: string }[] = [];
  for (const row of ROWS) {
    for (let col = 1; col <= COLS; col++) {
      seatsData.push({ seatNumber: `${row}${col}` });
    }
  }

  const show = await prisma.show.create({
    data: {
      movieTitle: "Interstellar",
      venueName: "PVR IMAX Lower Parel",
      showTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      price: 450,
      seats: {
        create: seatsData,
      },
    },
    include: { _count: { select: { seats: true } } },
  });

  console.log(
    `Seeded show id=${show.id} ("${show.movieTitle}" @ ${show.venueName}) with ${show._count.seats} seats.`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
