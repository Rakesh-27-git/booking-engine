import { Router } from "express";
import { prisma } from "../db/prisma.js";
import { sendError, sendSuccess } from "../utils/response.js";

const router = Router();

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

router.post("/confirm", async (req, res) => {
  const { showId, sessionId, seatIds } = req.body ?? {};
  if (!Number.isInteger(showId) || showId <= 0) {
    return sendError(res, 400, "Invalid showId");
  }

  if (
    !Array.isArray(seatIds) ||
    seatIds.length <= 0 ||
    seatIds.some((id) => !Number.isInteger(id) || id <= 0)
  ) {
    return sendError(res, 400, "Invalid seats");
  }

  if (typeof sessionId !== "string" || !sessionId.trim()) {
    return sendError(res, 401, "Session is not available");
  }

  if (new Set(seatIds).size !== seatIds.length) {
    return sendError(res, 400, "Duplicate seat IDs");
  }

  const sortedSeatIds = [...seatIds].sort((a, b) => a - b);

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const requestedSeats = await tx.$queryRaw<
        { id: number; seatNumber: string; status: string }[]
      >`
        SELECT id, "seatNumber", status 
        from "Seat" 
        where id = ANY(${sortedSeatIds}::int[]) AND "showId" = ${showId}
        ORDER BY id ASC 
        FOR UPDATE
        `;

      if (requestedSeats.length !== sortedSeatIds.length) {
        throw new HttpError(404, "Invalid Seats");
      }

      const unavailableSeats = requestedSeats.filter(
        (seat) => seat.status !== "AVAILABLE",
      );

      const unavailableSeatIds = unavailableSeats.map(
        (seat) => seat.seatNumber,
      );

      if (unavailableSeats.length > 0) {
        throw new HttpError(
          409,
          `${unavailableSeatIds.join(", ")} is not available`,
        );
      }

      const newBooking = await tx.booking.create({
        data: {
          status: "CONFIRMED",
          sessionId,
          showId,
          bookingSeat: {
            create: sortedSeatIds.map((seatId) => ({
              seatId,
            })),
          },
        },
      });

      const result = await tx.seat.updateMany({
        where: {
          showId,
          id: {
            in: sortedSeatIds,
          },
          status: "AVAILABLE",
        },
        data: {
          status: "BOOKED",
        },
      });

      if (result.count !== sortedSeatIds.length) {
        throw new HttpError(409, "Seats are unavailable");
      }

      return newBooking;
    });

    return sendSuccess(res, booking);
  } catch (error) {
    if (error instanceof HttpError) {
      return sendError(res, error.status, error.message);
    }
    console.error("Could not confirm your ticket", error);
    return sendError(res, 500, "Unable to book tickets");
  }
});

export default router;
