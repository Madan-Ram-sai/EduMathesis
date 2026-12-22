import "dotenv/config";
import http from "http";
import connectDB from "./db/index.js";
import { app } from "./app.js";
import { initSocketServer } from "./sockets/index.js";

connectDB()
  .then(async () => {
    const server = http.createServer(app);
    await initSocketServer(server);

    server.on("error", (error) => {
      console.log("ERR: ", error);
      throw error;
    });

    const PORT = process.env.PORT || 8000;
    server.listen(PORT, () => {
      console.log(`⚙️ Server is running at port : ${PORT}`);
    });
  })
  .catch((err) => {
    console.log("PostgreSQL connection failed !!! ", err);
  });
