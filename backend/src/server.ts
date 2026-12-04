import "dotenv/config";
import express from "express";
import cors from "cors";

import showRouter from "./routes/shows.js";
import bookingRouter from "./routes/bookings.js";
import { sendSuccess } from "./utils/response.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  return sendSuccess(res, { status: "ok" });
});

app.use("/api/shows", showRouter);
app.use("/api/bookings", bookingRouter);

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
