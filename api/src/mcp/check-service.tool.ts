import { z } from 'zod';
import { toHealthDto } from '@mappers';
import type { McpTool } from '@models';
import { healthService } from '@services';

/**
 * `check_service`: whether the recipe service and its database answer, and which version runs. It tells Claude a
 * connector that cannot reach the service from a service that is down.
 *
 * Golden example of an MCP tool: a class with the one instance mcp/index.ts registers; strict schemas, with a
 * description on every field; the four hints set; and the work in a service and a mapper, as a controller does.
 */
export class CheckServiceTool implements McpTool {
  readonly name = 'check_service';
  readonly title = 'Check the service';
  readonly description =
    'Checks that the recipe service and its database answer. Returns the status, the running version and the ' +
    'database status. Takes no arguments, reads no recipe and changes nothing.';
  readonly inputSchema = z.object({}).strict();
  readonly outputSchema = z
    .object({
      status: z.literal('ok').describe('Always "ok": the service answered.'),
      version: z.string().describe('The version of the running build.'),
      database: z.literal('ok').describe('Always "ok": the database answered; when it does not, the call fails.'),
    })
    .strict();
  readonly annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

  /**
   * @returns the service's status, as `GET /api/health` answers it, read through the output schema: a plain object, as
   * the protocol sends it, and an error here rather than a wrong result there.
   * @throws ServiceUnavailableError when the database does not answer.
   */
  async run(): Promise<z.output<CheckServiceTool['outputSchema']>> {
    return this.outputSchema.parse(toHealthDto(await healthService.report()));
  }
}

/** The instance the MCP server registers. */
export const checkServiceTool = new CheckServiceTool();
