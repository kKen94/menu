import { readFileSync } from 'node:fs';
import { CONSTANTS } from '@constants';
import type { ProblemList } from '@models';

/**
 * Reads the token the MCP server's callers send (ADR 0007). What is wrong with its file is said without what it holds.
 *
 * @param path - the token's file.
 * @param problems - where to say what is wrong with it.
 * @returns the token, without the line breaks after it: one to use only when no problem was said.
 */
export function readMcpToken(path: string, problems: ProblemList): string {
  const { MIN_LENGTH, PATTERN, FILE_LINE_BREAKS } = CONSTANTS.MCP.TOKEN;
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error: unknown) {
    const { code } = error as NodeJS.ErrnoException;
    problems.addIssue(`The token's file ${path} cannot be read (${String(code)})`);
    return '';
  }
  const token = text.replace(FILE_LINE_BREAKS, '');
  if (token.length < MIN_LENGTH || !PATTERN.test(token)) {
    problems.addIssue(
      `The token's file ${path} must hold one token of ${MIN_LENGTH} characters or more, made of letters, digits and ` +
        '-._~+/ (openssl rand -hex 32 > the file writes one)',
    );
  }
  return token;
}
