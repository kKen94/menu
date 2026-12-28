import { z } from 'zod';
import { CONSTANTS } from '@constants';

/**
 * A whole number that a tool takes as text too. An open chat can keep for hours the description a tool had before a
 * release (https://github.com/anthropics/claude-ai-mcp/issues/45), and sends a number it does not know of as text. So
 * this is for a number added to a tool that chats already know: its description still asks for a number.
 */
export const wholeNumberSchema = z.preprocess(
  value => (typeof value === 'string' && CONSTANTS.MCP.WHOLE_NUMBER.test(value) ? Number(value) : value),
  z.int(),
);
