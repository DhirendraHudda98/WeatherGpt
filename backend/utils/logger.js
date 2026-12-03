import pino from "pino";
import pinoHttp from "pino-http";

export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === "test" ? "silent" : "info"),
});

export const httpLogger = pinoHttp({
  logger,
  autoLogging: process.env.NODE_ENV !== "test",
});
