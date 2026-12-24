import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ApiError } from "./utils/ApiError.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(here, "..");
const app = express();

app.use(express.json({ limit: "16kb" }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || false, credentials: true }));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(backendRoot, "public")));
app.set("view engine", "ejs");
app.set("views", path.join(backendRoot, "views"));

import userRouter from "./routes/user.routes.js";
import chatRouter from "./routes/chat.routes.js";
import groupRouter from "./routes/group.routes.js";

app.use("/users", userRouter);
app.use("/chat", chatRouter);
app.use("/group", groupRouter);

const renderPage = (page, title) => (req, res) => res.render("index", { page, title });
app.get("/", renderPage("home", "Overview"));
app.get("/login", renderPage("login", "Sign in"));
app.get("/register", renderPage("register", "Create account"));
app.get("/groups", renderPage("groups", "Your groups"));
app.get("/groups/:groupId", renderPage("group", "Group details"));
app.get("/chat", renderPage("chat", "Messages"));
app.get("/account", renderPage("account", "Account settings"));

app.use((req, res, next) => next(new ApiError(404, "Page or endpoint not found")));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const prismaStatus = error.code === "P2002" ? 409 : error.code === "P2025" ? 404 : error.code === "P2003" ? 400 : undefined;
  const status = Number.isInteger(error.statusCode) ? error.statusCode : (error.name === "MulterError" || error.name === "PrismaClientValidationError" ? 400 : prismaStatus || 500);
  if (status >= 500) console.error(error);
  const message = status >= 500 ? "Something went wrong. Please try again." : (error.message || "Request failed");
  if (["/users", "/chat", "/group"].some((prefix) => req.path.startsWith(prefix))) {
    return res.status(status).json({ success: false, message });
  }
  return res.status(status).render("index", {
    page: "error",
    title: status === 404 ? "Page not found" : "Something went wrong",
    errorMessage: message,
    status
  });
});

export { app };
