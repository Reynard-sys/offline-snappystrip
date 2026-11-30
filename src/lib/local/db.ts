import Database from "better-sqlite3";
import { getLocalDatabasePath, type LocalEnv } from "./paths";
import { LOCAL_DB_MIGRATIONS } from "./schema";
import { ensureLocalStorageDirectoriesSync } from "./storage";

export type LocalSqliteDatabase = Database.Database;

type GlobalDbState = {
    db: LocalSqliteDatabase;
    dbPath: string;
};

const globalForLocalDb = globalThis as typeof globalThis & {
    __snappystripLocalDb?: GlobalDbState;
};

function configurePragmas(db: LocalSqliteDatabase): void {
    db.pragma("journal_mode = WAL");
    db.pragma("synchronous = NORMAL");
    db.pragma("foreign_keys = ON");
    db.pragma("busy_timeout = 5000");
    db.pragma("temp_store = MEMORY");
}

function applyMigrations(db: LocalSqliteDatabase): void {
    db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL
        );
    `);

    const appliedRows = db
        .prepare("SELECT version FROM schema_migrations")
        .all() as Array<{ version: number }>;
    const appliedVersions = new Set(appliedRows.map((row) => row.version));

    const insertMigration = db.prepare(
        "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
    );

    const runMigration = db.transaction((version: number, name: string, sql: string) => {
        db.exec(sql);
        insertMigration.run(version, name, new Date().toISOString());
    });

    for (const migration of LOCAL_DB_MIGRATIONS) {
        if (appliedVersions.has(migration.version)) {
            continue;
        }
        runMigration(migration.version, migration.name, migration.sql);
    }
}

export function initializeLocalDatabase(
    env: LocalEnv = process.env,
): LocalSqliteDatabase {
    const dbPath = getLocalDatabasePath(env);
    const existing = globalForLocalDb.__snappystripLocalDb;

    if (existing && existing.dbPath === dbPath && existing.db.open) {
        return existing.db;
    }

    if (existing && existing.db.open) {
        try {
            existing.db.close();
        } catch {
            // Best-effort cleanup when switching database path (e.g. in tests).
        }
        delete globalForLocalDb.__snappystripLocalDb;
    }

    ensureLocalStorageDirectoriesSync(env);

    const db = new Database(dbPath);
    try {
        configurePragmas(db);
        applyMigrations(db);
    } catch (error) {
        try {
            db.close();
        } catch {
            // Ignore close failure after initialization error.
        }
        throw error;
    }

    globalForLocalDb.__snappystripLocalDb = { db, dbPath };
    return db;
}

export function getLocalDatabase(
    env: LocalEnv = process.env,
): LocalSqliteDatabase {
    return initializeLocalDatabase(env);
}

export function getLocalDatabaseJournalMode(
    env: LocalEnv = process.env,
): string {
    const db = getLocalDatabase(env);
    const result = db.pragma("journal_mode", { simple: true });
    return String(result).toLowerCase();
}

export function closeLocalDatabase(): void {
    const existing = globalForLocalDb.__snappystripLocalDb;

    if (!existing) return;

    try {
        if (existing.db.open) {
            try {
                existing.db.pragma("wal_checkpoint(PASSIVE)");
            } catch {
                // Best-effort WAL checkpoint before close.
            }
            existing.db.close();
        }
    } finally {
        delete globalForLocalDb.__snappystripLocalDb;
    }
}
