import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BACKUPS_DIR_PATH, db } from './db.ts';

export interface BackupResult {
  fileName: string;
  filePath: string;
  bytes: number;
  createdAt: string;
}

/**
 * Creates a hot, transactionally consistent SQLite snapshot using VACUUM INTO
 * without shutting down the running server or truncating WAL history.
 */
export function createDatabaseBackup(targetDir = BACKUPS_DIR_PATH, keepLatest = 10): BackupResult {
  const resolvedDir = path.resolve(targetDir);
  if (!fs.existsSync(resolvedDir)) {
    fs.mkdirSync(resolvedDir, { recursive: true });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `decent_bookstore_backup_${stamp}.db`;
  const resolvedFile = path.resolve(resolvedDir, fileName);

  if (!resolvedFile.startsWith(resolvedDir + path.sep)) {
    throw new Error('Invalid backup destination path.');
  }

  const escapedSqlPath = resolvedFile.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escapedSqlPath}'`);

  // Prune older snapshots beyond retention threshold
  if (keepLatest > 0) {
    const snapshots = fs
      .readdirSync(resolvedDir)
      .filter((name) => name.startsWith('decent_bookstore_backup_') && name.endsWith('.db'))
      .sort()
      .reverse();
    for (const stale of snapshots.slice(keepLatest)) {
      const stalePath = path.resolve(resolvedDir, stale);
      if (stalePath.startsWith(resolvedDir + path.sep) && fs.existsSync(stalePath)) {
        fs.unlinkSync(stalePath);
      }
    }
  }

  const stat = fs.statSync(resolvedFile);
  return {
    fileName,
    filePath: resolvedFile,
    bytes: stat.size,
    createdAt: new Date().toISOString(),
  };
}

const isCliEntry = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isCliEntry) {
  const result = createDatabaseBackup();
  console.log(`Database backup created cleanly: ${result.filePath} (${result.bytes} bytes)`);
}
