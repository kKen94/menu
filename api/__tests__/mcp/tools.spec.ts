import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { MCP_TOOLS } from '@mcp';

/**
 * Walks a JSON Schema, down through the lists and the objects inside it.
 *
 * @param schema - the schema.
 * @param path - where it is; empty at the top.
 * @returns the path of every field that has no description.
 */
function undescribedFields(schema: z.core.JSONSchema._JSONSchema, path = ''): string[] {
  if (typeof schema === 'boolean') return [];
  const fields = Object.entries(schema.properties ?? {}).flatMap(([name, field]) => {
    const at = `${path}${name}`;
    const described = typeof field === 'object' && (field.description ?? '').trim() !== '';
    return [...(described ? [] : [at]), ...undescribedFields(field, `${at}.`)];
  });
  const items = schema.items === undefined || Array.isArray(schema.items) ? [] : [schema.items];
  return [...fields, ...items.flatMap(item => undescribedFields(item, path))];
}

// What Claude's connector directory asks of every tool (docs/idea-criteria-constraints.md, section 5).
describe('Given the MCP server’s tools', () => {
  describe('When Claude lists them', () => {
    it('Then there are fewer than 15, as the guides advise', () => {
      expect.assertions(1);

      expect(MCP_TOOLS.length).toBeLessThan(15);
    });

    it('Then no two share a name', () => {
      expect.assertions(1);

      expect(new Set(MCP_TOOLS.map(tool => tool.name)).size).toBe(MCP_TOOLS.length);
    });

    it.each(MCP_TOOLS.map(tool => [tool.name, tool] as const))(
      'Then %s has a name of lower-case words joined by _, 64 characters at most, a title and a description',
      (_name, tool) => {
        expect.assertions(4);

        expect(tool.name).toMatch(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/);
        expect(tool.name.length).toBeLessThanOrEqual(64);
        expect(tool.title.trim()).not.toBe('');
        expect(tool.description.trim()).not.toBe('');
      },
    );

    it.each(MCP_TOOLS.map(tool => [tool.name, tool] as const))(
      'Then every field %s takes and returns is described, down to the last one',
      (_name, tool) => {
        expect.assertions(2);

        expect(undescribedFields(z.toJSONSchema(tool.inputSchema, { io: 'input' }))).toEqual([]);
        expect(undescribedFields(z.toJSONSchema(tool.outputSchema))).toEqual([]);
      },
    );

    it('Then the walk that looks for them finds one that is not, inside a list too', () => {
      expect.assertions(1);
      const schema = z.object({
        plain: z.string(),
        list: z.array(z.object({ deep: z.string(), told: z.string().describe('Told.') })).describe('A list.'),
      });

      expect(undescribedFields(z.toJSONSchema(schema))).toEqual(['plain', 'list.deep']);
    });
  });
});
