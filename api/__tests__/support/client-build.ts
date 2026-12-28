import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BUILD_FILES, OUTSIDE } from '../mocks/client-build.mock.ts';

/** A small build of the client, written for a spec, and what lies next to it. */
export interface ClientBuild {
  /** The build's folder, to hand to `loadClientFiles`. */
  dir: string;
  /** Removes the build and the file next to it. */
  remove: () => Promise<void>;
}

/**
 * Writes the files of a small build of the client, a file next to the build and, inside the build, a link to that file.
 * The link and the file outside must never be served.
 *
 * @returns the build, in a new folder of the system's temporary directory.
 */
export async function writeClientBuild(): Promise<ClientBuild> {
  const root = await mkdtemp(join(tmpdir(), 'menu-client-build-'));
  const dir = join(root, 'browser');
  await mkdir(join(dir, 'icons'), { recursive: true });
  await mkdir(join(dir, 'media'));
  await mkdir(join(dir, '.well-known'));
  for (const [name, content] of Object.entries(BUILD_FILES)) await writeFile(join(dir, name), content);
  await writeFile(join(root, 'outside.html'), OUTSIDE);
  await symlink(join(root, 'outside.html'), join(dir, 'linked.html'));
  return { dir, remove: () => rm(root, { recursive: true, force: true }) };
}
