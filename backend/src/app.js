import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();

app.get("/",(req,res)=>{
  res.send("Welcome to EduMathesis Platform");
});

app.use(
  cors({
    origin: process.env.CORS_ORIGIN,
    credentials: true,
  })
);

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

// Importing routes
import userRouter from "./routes/user.routes.js";
import communityRouter from "./routes/community.routes.js";
import teacherRequestRouter from "./routes/teacher-request.routes.js";
import contentRouter from "./routes/content.routes.js";
import notificationRouter from "./routes/notifications.routes.js";
import chatRouter from "./routes/chat.routes.js";
import dashboardRouter from "./routes/dashboard.routes.js";

// Routes declaration
app.use("/api/v1/users", userRouter);
app.use("/api/v1/communities", communityRouter);
app.use("/api/v1/teacher-requests", teacherRequestRouter);
app.use("/api/v1/notifications", notificationRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/chats", chatRouter);
app.use("/api/v1", contentRouter);
// Global Error Handler
app.use((err, req, res, next) => {
    let statusCode = err.statusCode || (typeof err.code === 'number' && err.code >= 400 && err.code < 600 ? err.code : 500);
    let message = err.message || "Internal Server Error";

    if (err.code === 11000) {
      statusCode = 400;
      const keys = Object.keys(err.keyValue || {});
      message = keys.length ? `An account with this ${keys.join(', ')} already exists.` : "Duplicate entry found in database.";
    }

    return res.status(statusCode).json({
      success: false,
      message,
      errors: err.errors || []
    });
});

export { app };
