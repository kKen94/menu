/** What the server has from the repo: scripts/update.sh compares these files with every new commit. */
export const SERVER_FILES = ['compose.yaml', 'scripts/backup.sh', 'scripts/restore.sh', 'scripts/update.sh'] as const;

/** The release the server runs at first, and two later ones: commits, as forty digits. */
export const COMMITS = { running: 'a'.repeat(40), next: 'b'.repeat(40), later: 'c'.repeat(40) } as const;

/** How the messages name the three: their first seven digits. */
export const SHORT_COMMITS = { running: 'a'.repeat(7), next: 'b'.repeat(7), later: 'c'.repeat(7) } as const;
