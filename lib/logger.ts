type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

interface LogConfig {
  level: LogLevel;
  enabled: boolean;
}

const LOG_LEVELS: Record<LogLevel, number> = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
};

class Logger {
  private config: LogConfig;

  constructor() {
    const envLevel = (process.env.LOG_LEVEL || 'INFO').toUpperCase() as LogLevel;
    this.config = {
      level: LOG_LEVELS[envLevel] !== undefined ? envLevel : 'INFO',
      enabled: process.env.DISABLE_LOGGING !== 'true',
    };
  }

  private shouldLog(level: LogLevel): boolean {
    if (!this.config.enabled) return false;
    return LOG_LEVELS[level] >= LOG_LEVELS[this.config.level];
  }

  private formatMessage(level: LogLevel, message: string, meta?: any): string {
    const timestamp = new Date().toISOString();
    const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] ${level}: ${message}${metaStr}`;
  }

  debug(message: string, meta?: any) {
    if (this.shouldLog('DEBUG')) {
      console.log(this.formatMessage('DEBUG', message, meta));
    }
  }

  info(message: string, meta?: any) {
    if (this.shouldLog('INFO')) {
      console.log(this.formatMessage('INFO', message, meta));
    }
  }

  warn(message: string, meta?: any) {
    if (this.shouldLog('WARN')) {
      console.warn(this.formatMessage('WARN', message, meta));
    }
  }

  error(message: string, meta?: any) {
    if (this.shouldLog('ERROR')) {
      console.error(this.formatMessage('ERROR', message, meta));
    }
  }

  time(label: string): void {
    if (this.shouldLog('DEBUG')) {
      console.time(label);
    }
  }

  timeEnd(label: string): void {
    if (this.shouldLog('DEBUG')) {
      console.timeEnd(label);
    }
  }

  group(label: string): void {
    if (this.shouldLog('DEBUG')) {
      console.group(label);
    }
  }

  groupEnd(): void {
    if (this.shouldLog('DEBUG')) {
      console.groupEnd();
    }
  }

  searchFlow(step: string, message: string, meta?: any) {
    if (this.shouldLog('INFO')) {
      console.log(`[SEARCH ${step}] ${message}`, meta || '');
    }
  }
}

export const logger = new Logger();
