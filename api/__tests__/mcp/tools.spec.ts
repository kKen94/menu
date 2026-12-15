import { describe, expect, it } from 'vitest';
import { MCP_TOOLS } from '@mcp';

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
  });
});
