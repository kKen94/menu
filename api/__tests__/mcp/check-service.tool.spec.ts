import { describe, expect, it, vi } from 'vitest';
import { CheckServiceTool } from '@mcp';
import { ServiceUnavailableError } from '@models';
import { healthService } from '@services';

// The service is replaced here, at the tool's edge: its own spec checks what it does with the database.
describe('Given the check_service tool', () => {
  describe('When the service and its database answer', () => {
    it('Then it returns the status, the version and the database, as a plain object', async () => {
      expect.assertions(2);
      vi.spyOn(healthService, 'report').mockResolvedValue({ status: 'ok', version: '3.1.0-spec', database: 'ok' });

      const result = await new CheckServiceTool().run();

      expect(result).toStrictEqual({ status: 'ok', version: '3.1.0-spec', database: 'ok' });
      expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    });
  });

  describe('When the database does not answer', () => {
    it('Then the service’s error goes on, for the MCP middleware to answer as a tool error', async () => {
      expect.assertions(1);
      const failure = new ServiceUnavailableError('The database does not answer');
      vi.spyOn(healthService, 'report').mockRejectedValue(failure);

      await expect(new CheckServiceTool().run()).rejects.toBe(failure);
    });
  });

  describe('When Claude reads its definition', () => {
    it('Then it takes no arguments, and refuses any', () => {
      expect.assertions(2);
      const tool = new CheckServiceTool();

      expect(tool.inputSchema.safeParse({}).success).toBe(true);
      expect(tool.inputSchema.safeParse({ verbose: true }).success).toBe(false);
    });

    it('Then it says it only reads, gives the same answer twice, and reaches nothing outside the service', () => {
      expect.assertions(1);

      expect(new CheckServiceTool().annotations).toEqual({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
    });
  });
});
