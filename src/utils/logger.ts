import { Connection } from 'vscode-languageserver';

export interface LogContext {
  requestId?: string;
  method?: string;
  uri?: string;
  [key: string]: unknown;
}

export interface TimingInfo {
  requestId: string;
  method: string;
  duration: number;
  timestamp: number;
  context?: Record<string, unknown>;
}

class Logger {
  private connection: Connection | null = null;
  private timings: Map<string, number> = new Map();
  private requestCounter = 0;

  setConnection(conn: Connection): void {
    this.connection = conn;
  }

  generateRequestId(): string {
    return `req_${Date.now()}_${++this.requestCounter}`;
  }

  info(message: string, context?: LogContext): void {
    const logEntry = this.formatLog('INFO', message, context);
    if (this.connection) {
      this.connection.console.info(logEntry);
    } else {
      console.info(logEntry);
    }
  }

  warn(message: string, context?: LogContext): void {
    const logEntry = this.formatLog('WARN', message, context);
    if (this.connection) {
      this.connection.console.warn(logEntry);
    } else {
      console.warn(logEntry);
    }
  }

  error(message: string, context?: LogContext): void {
    const logEntry = this.formatLog('ERROR', message, context);
    if (this.connection) {
      this.connection.console.error(logEntry);
    } else {
      console.error(logEntry);
    }
  }

  debug(message: string, context?: LogContext): void {
    const logEntry = this.formatLog('DEBUG', message, context);
    if (this.connection) {
      this.connection.console.log(logEntry);
    } else {
      console.log(logEntry);
    }
  }

  startTiming(requestId: string): void {
    this.timings.set(requestId, Date.now());
  }

  endTiming(requestId: string, method: string, context?: Record<string, unknown>): TimingInfo | null {
    const startTime = this.timings.get(requestId);
    if (!startTime) {
      this.warn('No start time found for request', { requestId, method });
      return null;
    }

    const endTime = Date.now();
    const duration = endTime - startTime;
    this.timings.delete(requestId);

    const timingInfo: TimingInfo = {
      requestId,
      method,
      duration,
      timestamp: endTime,
      context,
    };

    this.info(`Request completed: ${method}`, {
      requestId,
      duration: `${duration}ms`,
      ...context,
    });

    return timingInfo;
  }

  private formatLog(level: string, message: string, context?: LogContext): string {
    const timestamp = new Date().toISOString();
    // FR-015: Structured JSON logging (excluding source code, only token counts)
    const logEntry = {
      timestamp,
      level,
      message,
      ...context,
    };
    return JSON.stringify(logEntry);
  }
}

export const logger = new Logger();
