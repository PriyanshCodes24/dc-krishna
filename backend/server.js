const http = require("http");
const { Server } = require("socket.io");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const {
  authMiddleware,
  verifyResidentToken,
} = require("./middleware/authMiddleware");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

// Socket.IO gatekeeper: reject unauthenticated connections
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) {
    return next(new Error("AUTH_REQUIRED"));
  }

  const decoded = verifyResidentToken(token);
  if (!decoded) {
    return next(new Error("AUTH_INVALID"));
  }

  socket.user = decoded;
  next();
});

io.on("connection", (socket) => {
  console.log(
    `Socket connected: plot=${socket.user?.plotNo} admin=${socket.user?.isAdmin}`,
  );
  socket.on("disconnect", () => {
    console.log(`Socket disconnected: plot=${socket.user?.plotNo}`);
  });
});

app.set("io", io);
app.use(cors());
app.use(express.json());

// --- PUBLIC ROUTES (no token required) ---
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", require("./routes/auth"));

// --- GATEKEEPER: everything below requires a valid JWT ---
app.use("/api", authMiddleware);

app.use("/api/plots", require("./routes/plots"));
app.use("/api/events", require("./routes/events"));
app.use("/api/receipts", require("./routes/receipts"));
app.use("/api/polls", require("./routes/polls"));
app.use("/api/suggestions", require("./routes/suggestions"));
app.use("/api/useful-numbers", require("./routes/usefulNumbers"));

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB Connected");
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => console.error(err));
