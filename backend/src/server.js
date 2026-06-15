import "dotenv/config";
import express from "express";
import cors from "cors";
import supportRoutes from "./routes/supportRoutes.js";
import { connectDB } from "./db/connection.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.use("/api/support", supportRoutes);

// Connect to MongoDB, then start listening
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Order Support Agent backend running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });
