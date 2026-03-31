const express = require("express");
require("dotenv").config();

const routes = require("./api/routes");
const { worker } = require("./worker/worker");
const connectDB = require("./entity/db");

const app = express();

app.use(express.json());
app.use("/", routes);

const startServer = async () => {
  try {
    await connectDB(); 

    app.listen(process.env.PORT, () => {
      console.log(`Server running on port ${process.env.PORT}`);
      console.log("Worker started and listening for jobs");
    });
  } catch (error) {
    console.error("Failed to connect DB ❌", error);
    process.exit(1);
  }
};

startServer();