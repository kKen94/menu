import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { CONSTANTS } from '@constants';
import { logger, runMcpTool } from '@helpers';
import { BadRequestError, type McpTool, ServiceUnavailableError } from '@models';

/**
 * A tool whose run does what the case needs.
 *
 * @param run - what the tool does.
 * @returns the tool.
 */
function toolThat(run: McpTool['run']): McpTool {
  return {
    name: 'spec_tool',
    title: 'Spec tool',
    description: 'A tool for these specs.',
    inputSchema: z.object({}),
    outputSchema: z.object({ answer: z.string() }),
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    run,
  };
}

describe('Given a tool call', () => {
  describe('When the tool answers', () => {
    it('Then the result goes back as structured content and as its JSON, and the log gets the call', async () => {
      expect.assertions(2);
      const httpLog = vi.spyOn(logger, 'http');

      const result = await runMcpTool(
        toolThat(() => Promise.resolve({ answer: 'forty-two' })),
        {},
      );

      expect(result).toEqual({
        content: [{ type: 'text', text: '{"answer":"forty-two"}' }],
        structuredContent: { answer: 'forty-two' },
      });
      expect(httpLog.mock.calls).toEqual([['MCP spec_tool answered', { durationMs: expect.any(Number) }]]);
    });

    it('Then the tool gets the arguments as they came', async () => {
      expect.assertions(1);
      const run = vi.fn<McpTool['run']>().mockResolvedValue({ answer: 'ok' });

      await runMcpTool(toolThat(run), { servings: 4 });

      expect(run.mock.calls).toEqual([[{ servings: 4 }]]);
    });
  });

  describe('When the tool refuses the call with a 4xx', () => {
    it('Then the caller gets its message and is told to change the arguments, and the log gets a warning', async () => {
      expect.assertions(2);
      const warnLog = vi.spyOn(logger, 'warn');

      const result = await runMcpTool(
        toolThat(() => Promise.reject(new BadRequestError('The heat goes from 1 to 9'))),
        {},
      );

      expect(result).toEqual({
        isError: true,
        content: [{ type: 'text', text: `The heat goes from 1 to 9. ${CONSTANTS.MCP.ERROR_HINTS.REQUEST}` }],
      });
      expect(warnLog.mock.calls).toEqual([
        ['MCP spec_tool refused: The heat goes from 1 to 9', { status: 400, durationMs: expect.any(Number) }],
      ]);
    });
  });

  describe('When the tool fails with a 5xx written for the caller', () => {
    it('Then the caller gets its message and is told to try again, and the log keeps the cause', async () => {
      expect.assertions(2);
      const errorLog = vi.spyOn(logger, 'error');
      const failure = new ServiceUnavailableError('The database does not answer', {
        cause: new Error('connect ECONNREFUSED 127.0.0.1:5432'),
      });

      const result = await runMcpTool(
        toolThat(() => Promise.reject(failure)),
        {},
      );

      expect(result).toEqual({
        isError: true,
        content: [{ type: 'text', text: `The database does not answer. ${CONSTANTS.MCP.ERROR_HINTS.SERVER}` }],
      });
      expect(errorLog.mock.calls).toEqual([
        [
          'MCP spec_tool failed',
          {
            status: 503,
            durationMs: expect.any(Number),
            stack: expect.stringMatching(/^ServiceUnavailableError: The database does not answer\n/),
            cause: expect.stringMatching(/^Error: connect ECONNREFUSED 127\.0\.0\.1:5432\n/),
          },
        ],
      ]);
    });
  });

  describe('When the tool fails in a way nobody wrote for the caller', () => {
    it('Then the caller gets a generic message and never the real one, which the log keeps', async () => {
      expect.assertions(3);
      const errorLog = vi.spyOn(logger, 'error');

      const result = await runMcpTool(
        toolThat(() => Promise.reject(new Error('connect ECONNREFUSED 10.0.0.7:5432'))),
        {},
      );

      expect(result).toEqual({
        isError: true,
        content: [{ type: 'text', text: `Internal Server Error. ${CONSTANTS.MCP.ERROR_HINTS.SERVER}` }],
      });
      expect(JSON.stringify(result)).not.toContain('ECONNREFUSED');
      expect(errorLog).toHaveBeenCalledWith(
        'MCP spec_tool failed',
        expect.objectContaining({
          status: 500,
          stack: expect.stringMatching(/^Error: connect ECONNREFUSED 10\.0\.0\.7:5432\n/),
        }),
      );
    });

    it('Then something thrown that is not an Error reaches the log as text', async () => {
      expect.assertions(2);
      const errorLog = vi.spyOn(logger, 'error');

      const result = await runMcpTool(
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case is a non-Error value
        toolThat(() => Promise.reject('a string, not an Error')),
        {},
      );

      expect(result).toMatchObject({ isError: true });
      expect(errorLog).toHaveBeenCalledWith(
        'MCP spec_tool failed',
        expect.objectContaining({ status: 500, stack: 'a string, not an Error' }),
      );
    });
  });
});
