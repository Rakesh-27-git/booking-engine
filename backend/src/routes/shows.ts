import { Router } from "express";
import { prisma } from "../db/prisma.js";
import { sendError, sendSuccess } from "../utils/response.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    const shows = await prisma.show.findMany({
      orderBy: { showTime: "asc" },
    });
    return sendSuccess(res, shows);
  } catch (error) {
    console.error("Error fetching shows:", error);
    return sendError(res, 500, "Unable to fetch shows");
  }
});

router.get("/:showId/seats", async (req, res) => {
  try {
    const showId = Number(req.params.showId);
    if (!Number.isInteger(showId) || showId <= 0) {
      return sendError(res, 400, "showId must be a positive integer");
    }

    const seats = await prisma.seat.findMany({
      where: { showId },
      orderBy: { id: "asc" },
    });

    if (!seats) {
      return sendError(res, 404, "show not found");
    }

    return sendSuccess(res, seats);
  } catch (error) {
    console.error("Error fetching seats:", error);
    return sendError(res, 500, "Unable to fetch seats");
  }
});

export default router;
