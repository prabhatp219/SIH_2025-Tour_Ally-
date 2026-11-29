// server.js
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();
if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required");

console.log("NEW SERVER FILE DEPLOYED");

const User = require("./models/User");
const adminRoutes = require("./routes/adminRoutes");
const { auth } = require("./middleware/auth");

const app = express();

// ---------------- Middleware ----------------
app.use(cors());
app.use(express.json());
app.use("/api/admin", adminRoutes);

// ---------------- MongoDB Connection ----------------
let isConnected = false;

const connectDB = async () => {
  if (isConnected) return;

  try {
    await mongoose.connect(process.env.MONGO_URI);

    isConnected = true;
    console.log("MongoDB Connected");
    console.log("Database:", mongoose.connection.name);
    console.log("Host:", mongoose.connection.host);
  } catch (error) {
    console.error("MongoDB Connection Error:", error.message);
    throw error;
  }
};

// ---------------- Signup Route ----------------
app.post("/api/signup", async (req, res) => {
  try {
    await connectDB();

    const { firstName, lastName, username, email, password } = req.body;

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({ message: "Username already taken" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      firstName,
      lastName,
      username,
      email,
      password: hashedPassword,
      role: "user",
    });

    await user.save();

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "Signup successful",
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Signup Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------- Signin Route ----------------
app.post("/api/signin", async (req, res) => {
  try {
    await connectDB();

    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Signin Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------- Emergency Contact Routes ----------------

app.get("/api/emergency-contact", auth, async (req, res) => {
  try {
    await connectDB();

    const user = await User.findById(req.user.id).select("emergencyContact");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      emergencyContact: user.emergencyContact || ""
    });
  } catch (err) {
    console.error("Emergency Contact Fetch Error:", err.message);
    res.status(500).json({ message: "Unable to fetch emergency contact" });
  }
});

app.put("/api/emergency-contact", auth, async (req, res) => {
  try {
    await connectDB();

    const { emergencyContact } = req.body;

    if (
      typeof emergencyContact !== "string" ||
      !/^\\+[1-9]\\d{7,14}$/.test(emergencyContact)
    ) {
      return res.status(400).json({
        message: "Enter a valid phone number with country code"
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user.id,
      { emergencyContact },
      { new: true, runValidators: true }
    ).select("emergencyContact");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      message: "Emergency contact saved",
      emergencyContact: user.emergencyContact
    });
  } catch (err) {
    console.error("Emergency Contact Save Error:", err.message);
    res.status(500).json({ message: "Unable to save emergency contact" });
  }
});

// ---------------- Health Check ----------------
app.get("/", (req, res) => {
  res.send("Server is running");
});

// ---------------- Local Development ----------------
const PORT = process.env.PORT || 6000;

if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

// ---------------- Export for Vercel ----------------
module.exports = app;
