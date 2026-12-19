import "dotenv/config";

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import connectDB from "./config/db";

import productRoutes from "./routes/route.product";
import courseRoutes from "./routes/route.course";
import merchantRoutes from "./routes/route.merchant";
import authRoutes from "./routes/route.user";
import webhookRoutes from "./routes/routes.webhook";

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Stripe requires the raw request body. Register this before express.json().
app.use("/webhook", webhookRoutes);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
  })
);

// A lightweight endpoint for deployment and runtime checks.
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    database:
      mongoose.connection.readyState === 1 ? "connected" : "not-connected",
  });
});

// Connect lazily inside each warm serverless instance. Never terminate the
// serverless process when the database is unavailable.
app.use(async (_req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error(
      "Database connection failed:",
      error instanceof Error ? error.message : "Unknown database error"
    );
    res.status(503).json({
      success: false,
      message: "Database is currently unavailable",
    });
  }
});

app.use("/auth", authRoutes);
app.use("/products", productRoutes);
app.use("/courses", courseRoutes);
app.use("/merchant", merchantRoutes);

// Vercel imports the Express app; local development can still use npm start.
if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

export default app;
