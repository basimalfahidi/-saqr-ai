# SAQR Private Storage

This adapter stores the SAQR-owned search index as a versioned JSON snapshot on a private filesystem directory.

## Privacy controls

- The storage directory is created with owner-only permissions (0700).
- Snapshot and temporary files use owner-only permissions (0600).
- Writes use a temporary file, fsync, and atomic rename to avoid partially written snapshots.
- The adapter rejects symlink/non-regular index paths, malformed snapshots, and snapshots above the configured size limit.
- No credentials or user conversations belong in this search index or in Git.

## Configuration

Pass an absolute, persistent directory to `PrivateFileStore`, for example `/var/lib/saqr/search`. The directory must be on storage that survives service restarts and redeploys. Do not point it into the Git checkout or a public static directory.

## Important deployment limitation

This code provides a private storage adapter; it does not provision a disk or make an ephemeral host persistent. Before production use, attach a private persistent disk to the runtime and set its mount path as the storage directory. Backups, encryption-at-rest, disk monitoring, and restore drills must be configured at the hosting/storage layer. GitHub remains source control only.
