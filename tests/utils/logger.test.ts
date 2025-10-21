import { logger, LogContext } from '../../src/utils/logger';

describe('Logger (FR-015, SC-010)', () => {
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    // Spy on console methods since connection not available in tests
    consoleSpy = jest.spyOn(console, 'info').mockImplementation();
    jest.spyOn(console, 'warn').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
    jest.spyOn(console, 'log').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Request ID Generation', () => {
    it('should generate unique request IDs', () => {
      const id1 = logger.generateRequestId();
      const id2 = logger.generateRequestId();
      expect(id1).not.toBe(id2);
    });

    it('should prefix request IDs with req_', () => {
      const id = logger.generateRequestId();
      expect(id).toMatch(/^req_/);
    });
  });

  describe('Timing Operations', () => {
    it('should track timing for request', () => {
      const requestId = logger.generateRequestId();
      logger.startTiming(requestId);
      
      // Simulate some work
      const result = logger.endTiming(requestId, 'test/method');
      
      expect(result).toBeDefined();
      expect(result?.requestId).toBe(requestId);
      expect(result?.method).toBe('test/method');
      expect(result?.duration).toBeGreaterThanOrEqual(0);
    });

    it('should return null for non-existent timing', () => {
      const result = logger.endTiming('non-existent', 'test/method');
      expect(result).toBeNull();
    });

    it('should clean up timing after endTiming', () => {
      const requestId = logger.generateRequestId();
      logger.startTiming(requestId);
      logger.endTiming(requestId, 'test/method');
      
      // Second call should return null
      const result = logger.endTiming(requestId, 'test/method');
      expect(result).toBeNull();
    });

    it('should include context in timing result', () => {
      const requestId = logger.generateRequestId();
      logger.startTiming(requestId);
      
      const context = { uri: 'file:///test.crm', lineCount: 100 };
      const result = logger.endTiming(requestId, 'parse', context);
      
      expect(result?.context).toEqual(context);
    });
  });

  describe('Log Formatting', () => {
    it('should format info messages', () => {
      logger.info('Test message');
      expect(consoleSpy).toHaveBeenCalled();
      const call = consoleSpy.mock.calls[0][0];
      // FR-015: Structured JSON logging
      const parsed = JSON.parse(call);
      expect(parsed.level).toBe('INFO');
      expect(parsed.message).toBe('Test message');
    });

    it('should include context in log messages', () => {
      const context: LogContext = { requestId: 'req_123', method: 'test' };
      logger.info('Test with context', context);
      
      const call = consoleSpy.mock.calls[0][0];
      const parsed = JSON.parse(call);
      expect(parsed.requestId).toBe('req_123');
      expect(parsed.method).toBe('test');
    });

    it('should include timestamp in log messages', () => {
      logger.info('Timestamped message');
      const call = consoleSpy.mock.calls[0][0];
      const parsed = JSON.parse(call);
      // ISO 8601 format check
      expect(parsed.timestamp).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });

  describe('Log Levels', () => {
    it('should log info messages', () => {
      const spy = jest.spyOn(console, 'info');
      logger.info('Info message');
      expect(spy).toHaveBeenCalled();
    });

    it('should log warn messages', () => {
      const spy = jest.spyOn(console, 'warn');
      logger.warn('Warning message');
      expect(spy).toHaveBeenCalled();
    });

    it('should log error messages', () => {
      const spy = jest.spyOn(console, 'error');
      logger.error('Error message');
      expect(spy).toHaveBeenCalled();
    });

    it('should log debug messages', () => {
      const spy = jest.spyOn(console, 'log');
      logger.debug('Debug message');
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('Request Timing Workflow', () => {
    it('should complete full request timing cycle', () => {
      const requestId = logger.generateRequestId();
      logger.startTiming(requestId);
      logger.debug('Processing request', { requestId });
      
      // Simulate work
      const start = Date.now();
      while (Date.now() - start < 5) {
        // Small delay
      }
      
      const result = logger.endTiming(requestId, 'textDocument/completion', {
        itemCount: 10
      });
      
      expect(result).toBeDefined();
      expect(result?.duration).toBeGreaterThan(0);
      expect(consoleSpy).toHaveBeenCalled();
      
      // Check that completion log includes duration
      const logs = consoleSpy.mock.calls.map(c => c[0]);
      const completionLog = logs.find(l => l.includes('Request completed'));
      expect(completionLog).toBeDefined();
      expect(completionLog).toContain('duration');
    });
  });
});
