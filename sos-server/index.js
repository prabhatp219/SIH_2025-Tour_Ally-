const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const twilio = require("twilio");
const rateLimit = require("express-rate-limit");
require("dotenv").config();

const app = express();

app.use(cors({
  origin: "https://sih-2025-tour-ally.vercel.app",
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "10kb" }));

const User = mongoose.model(
  "User",
  new mongoose.Schema({
    emergencyContact: { type: String, default: "" }
  }),
  process.env.USER_COLLECTION || "users"
);

const client = twilio(
  process.env.TWILIO_SID,
  process.env.TWILIO_AUTH_TOKEN
);

let isConnected = false;

async function connectDB() {
  if (isConnected) return;

  await mongoose.connect(process.env.MONGO_URI);
  isConnected = true;
  console.log("SOS MongoDB connected");
}

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";

    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const token = authHeader.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    if (!payload.id) {
      return res.status(401).json({ error: "Invalid token" });
    }

    req.userId = payload.id;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

const sosLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: req => req.userId,
  message: { error: "SOS request limit reached. Please try again later." }
});

app.get("/", (req, res) => {
  res.send("Tour Ally SOS service is running");
});

app.post("/send-sms", authenticate, sosLimiter, async (req, res) => {
  try {
    await connectDB();

    const { lat, lng } = req.body;

    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 || lat > 90 ||
      lng < -180 || lng > 180
    ) {
      return res.status(400).json({ error: "Invalid location coordinates" });
    }

    const user = await User.findById(req.userId).select("emergencyContact");

    if (!user || !user.emergencyContact) {
      return res.status(400).json({
        error: "Please save an emergency contact first"
      });
    }

    const mapLink = `https://www.google.com/maps?q=${lat},${lng}`;

    const message =
      `Emergency SOS! I need help. My current location: ${mapLink}`;

    const sms = await client.messages.create({
      body: message,
      from: process.env.TWILIO_NUMBER,
      to: user.emergencyContact
    });

    res.json({
      success: true,
      message: "SOS message sent",
      sid: sms.sid
    });
  } catch (err) {
    console.error("SOS error:", err.message);
    res.status(500).json({ error: "Unable to send SOS message" });
  }
});

module.exports = app;
