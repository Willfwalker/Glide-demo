const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Define log colors
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

// Tell winston about the colors
winston.addColors(colors);

// Determine the current environment
const env = process.env.NODE_ENV || 'development';
const isDevelopment = env === 'development';
const isVercel = process.env.VERCEL === '1';

// Format for logs
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack, ...metadata }) => {
    let msg = `${timestamp} [${level.toUpperCase()}]: ${message}`;

    // Add metadata if exists
    if (Object.keys(metadata).length > 0) {
      msg += ` | ${JSON.stringify(metadata)}`;
    }

    // Add stack trace if error
    if (stack) {
      msg += `\n${stack}`;
    }

    return msg;
  })
);

// Create transports array
const transports = [];

// Only add file transports in development (not in Vercel)
if (isDevelopment && !isVercel) {
  // Require winston-daily-rotate-file only when needed
  require('winston-daily-rotate-file');

  // Create logs directory
  const logsDir = path.join(__dirname, '..', 'logs');

  // Ensure logs directory exists
  try {
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    // Daily rotate file transport for all logs
    transports.push(new winston.transports.DailyRotateFile({
      filename: path.join(logsDir, '%DATE%-combined.txt'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat,
      level: 'debug', // Log everything to file
    }));

    // Daily rotate file transport for errors only
    transports.push(new winston.transports.DailyRotateFile({
      filename: path.join(logsDir, '%DATE%-errors.txt'),
      datePattern: 'YYYY-MM-DD',
      maxSize: '20m',
      maxFiles: '30d',
      format: logFormat,
      level: 'error',
    }));
  } catch (error) {
    console.warn('Could not create logs directory, file logging disabled:', error.message);
  }
}

// Create the logger
// In development, use 'debug' level for verbose output
// Set LOG_LEVEL in .env to override (e.g., LOG_LEVEL=warn for quieter logs)
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info'),
  levels,
  format: logFormat,
  transports,
  exitOnError: false,
});

// Add exception and rejection handlers only in development
if (isDevelopment && !isVercel) {
  try {
    const logsDir = path.join(__dirname, '..', 'logs');

    logger.exceptions.handle(
      new winston.transports.DailyRotateFile({
        filename: path.join(logsDir, '%DATE%-exceptions.txt'),
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '30d',
        format: logFormat,
      })
    );

    logger.rejections.handle(
      new winston.transports.DailyRotateFile({
        filename: path.join(logsDir, '%DATE%-rejections.txt'),
        datePattern: 'YYYY-MM-DD',
        maxSize: '20m',
        maxFiles: '30d',
        format: logFormat,
      })
    );
  } catch (error) {
    console.warn('Could not setup exception/rejection file handlers:', error.message);
  }
}

// Add console transport for development or production (Vercel)
if (isDevelopment || isVercel) {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize({ all: true }),
        winston.format.simple()
      ),
    })
  );
}

// Create a stream for Morgan HTTP request logging
logger.stream = {
  write: (message) => {
    logger.http(message.trim());
  },
};

// Override console methods to capture all logs
// In development, also call original console methods for direct debugging access
const originalConsoleLog = console.log;
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;
const originalConsoleInfo = console.info;
const originalConsoleDebug = console.debug;

console.log = (...args) => {
  const message = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
  ).join(' ');
  logger.info(message);
  if (isDevelopment) {
    originalConsoleLog.apply(console, args);
  }
};

console.error = (...args) => {
  const message = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
  ).join(' ');
  logger.error(message);
  if (isDevelopment) {
    originalConsoleError.apply(console, args);
  }
};

console.warn = (...args) => {
  const message = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
  ).join(' ');
  logger.warn(message);
  if (isDevelopment) {
    originalConsoleWarn.apply(console, args);
  }
};

console.info = (...args) => {
  const message = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
  ).join(' ');
  logger.info(message);
  if (isDevelopment) {
    originalConsoleInfo.apply(console, args);
  }
};

console.debug = (...args) => {
  const message = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg, null, 2) : arg
  ).join(' ');
  logger.debug(message);
  if (isDevelopment) {
    originalConsoleDebug.apply(console, args);
  }
};

// Log system startup (only in verbose mode)
if (process.env.LOG_LEVEL === 'debug' || process.env.LOG_LEVEL === 'info') {
  logger.info('Logger initialized');
  logger.info(`Environment: ${env}, Log level: ${process.env.LOG_LEVEL || (isDevelopment ? 'warn' : 'info')}`);
}

module.exports = logger;