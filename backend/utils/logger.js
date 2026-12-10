const winston = require("winston");
const path = require("path");
const fs = require("fs");

// Create logs folder automatically
const logDirectory = path.join(__dirname, "../logs");

if (!fs.existsSync(logDirectory)) {
  fs.mkdirSync(logDirectory, { recursive: true });
}

// Log format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: "YYYY-MM-DD HH:mm:ss"
  }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create Winston logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || "info",

  format: logFormat,

  transports: [
    // Save all logs
    new winston.transports.File({
      filename: path.join(logDirectory, "combined.log")
    }),

    // Save only errors
    new winston.transports.File({
      filename: path.join(logDirectory, "error.log"),
      level: "error"
    }),

    // Display logs in terminal
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.timestamp({
          format: "HH:mm:ss"
        }),
        winston.format.printf(({ timestamp, level, message, stack }) => {
          return `${timestamp} ${level}: ${stack || message}`;
        })
      )
    })
  ]
});

module.exports = logger;