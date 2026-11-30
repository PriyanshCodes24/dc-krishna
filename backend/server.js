const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/plots", require("./routes/plots"));
app.use("/api/events", require("./routes/events"));
app.use("/api/receipts", require("./routes/receipts"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/polls", require("./routes/polls"));
// app.post("/api/auth/verify-pin", (req, res) => {
//   const { pin } = req.body;
//   if (pin && pin === process.env.ADMIN_PIN) {
//     return res.json({ valid: true });
//   }
//   return res
//     .status(401)
//     .json({ valid: false, message: "Incorrect Committee PIN" });
// });

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB Connected");
    app.listen(process.env.PORT || 5000, () =>
      console.log("Server running on port 5000"),
    );
  })
  .catch((err) => console.error(err));
