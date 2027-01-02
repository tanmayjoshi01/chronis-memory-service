import { sql } from "drizzle-orm";

import {
    pgTable,
    uuid,
    varchar,
    text,
    timestamp,
    index,
    uniqueIndex,
    boolean,
    bigint,
    primaryKey,
    jsonb,
    check
} from "drizzle-orm/pg-core";

// ============================================
// USERS TABLE
// ============================================

export const users = pgTable("users", {
    id: uuid("id")
        .defaultRandom()
        .primaryKey(),

    email: varchar("email", {
        length: 254
    })
        .notNull()
        .unique(),

    passwordHash: text("password_hash")
        .notNull(),

    displayName: varchar("display_name", {
        length: 100
    }),

    createdAt: timestamp("created_at", {
        withTimezone: true,
        mode: "date"
    })
        .defaultNow()
        .notNull()
});

// ============================================
// SESSIONS TABLE
// ============================================

export const sessions = pgTable(
    "sessions",
    {
        id: uuid("id")
            .defaultRandom()
            .primaryKey(),

        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, {
                onDelete: "cascade"
            }),

        tokenHash: varchar("token_hash", {
            length: 64
        })
            .notNull(),

        expiresAt: timestamp("expires_at", {
            withTimezone: true,
            mode: "date"
        })
            .notNull(),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date"
        })
            .defaultNow()
            .notNull(),

        revokedAt: timestamp("revoked_at", {
            withTimezone: true,
            mode: "date"
        })
    },
    (table) => [
        uniqueIndex("sessions_token_hash_unique")
            .on(table.tokenHash),

        index("sessions_user_id_idx")
            .on(table.userId),

        index("sessions_expires_at_idx")
            .on(table.expiresAt)
    ]
);

// ============================================
// DEVICES TABLE
// ============================================

export const devices = pgTable(
    "devices",
    {
        id: uuid("id")
            .defaultRandom()
            .primaryKey(),

        userId: uuid("user_id")
            .notNull()
            .references(() => users.id, {
                onDelete: "cascade"
            }),

        deviceIdentifier: varchar("device_identifier", {
            length: 128
        })
            .notNull(),

        secretHash: varchar("secret_hash", {
            length: 64
        })
            .notNull(),

        switchState: boolean("switch_state")
            .default(false)
            .notNull(),

        switchUpdatedAt: timestamp("switch_updated_at", {
            withTimezone: true,
            mode: "date"
        })
            .defaultNow()
            .notNull(),

        createdAt: timestamp("created_at", {
            withTimezone: true,
            mode: "date"
        })
            .defaultNow()
            .notNull()
    },
    (table) => [
        uniqueIndex("devices_identifier_unique")
            .on(table.deviceIdentifier),

        index("devices_user_id_idx")
            .on(table.userId)
    ]
);

// ============================================
// EVENTS TABLE
// ============================================

export const events = pgTable(
    "events",
    {
        id: uuid("id")
            .defaultRandom()
            .primaryKey(),

        deviceId: uuid("device_id")
            .notNull()
            .references(() => devices.id, {
                onDelete: "cascade"
            }),

        eventIdentifier: varchar("event_identifier", {
            length: 128
        })
            .notNull(),

        sequenceNumber: bigint("sequence_number", {
            mode: "number"
        })
            .notNull(),

        capturedAt: timestamp("captured_at", {
            withTimezone: true,
            mode: "date"
        })
            .notNull(),

        payload: text("payload")
            .notNull(),

        receivedAt: timestamp("received_at", {
            withTimezone: true,
            mode: "date"
        })
            .defaultNow()
            .notNull()
    },
    (table) => [
        uniqueIndex("events_device_identifier_unique")
            .on(table.deviceId, table.eventIdentifier),

        uniqueIndex("events_device_sequence_unique")
            .on(table.deviceId, table.sequenceNumber),

        index("events_device_capture_time_idx")
            .on(
                table.deviceId,
                table.capturedAt,
                table.sequenceNumber
            )
    ]
);

export const memories = pgTable(
    "memories",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        memoryType: varchar("memory_type", { length: 16 }).notNull(),
        content: text("content").notNull(),
        normalizedContent: text("normalized_content").notNull(),
        deterministicKey: varchar("deterministic_key", { length: 64 }).notNull(),
        firstObservedAt: timestamp("first_observed_at", { withTimezone: true, mode: "date" }).notNull(),
        lastObservedAt: timestamp("last_observed_at", { withTimezone: true, mode: "date" }).notNull(),
        createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
        updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull()
    },
    table => [
        uniqueIndex("memories_user_key_unique").on(table.userId, table.deterministicKey),
        index("memories_user_observed_idx").on(table.userId, table.lastObservedAt)
    ]
);

export const memorySources = pgTable(
    "memory_sources",
    {
        memoryId: uuid("memory_id").notNull().references(() => memories.id, { onDelete: "cascade" }),
        eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" })
    },
    table => [
        primaryKey({ columns: [table.memoryId, table.eventId] }),
        index("memory_sources_event_idx").on(table.eventId)
    ]
);
export type ExportStatus = "pending" | "processing" | "completed" | "failed";
export type PrivacyAction = "export_requested" | "export_completed" | "export_failed" | "erasure_completed";
export type PrivacyResult = "success" | "failure";

export const exportJobs = pgTable(
    "export_jobs",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        status: varchar("status", { length: 16 }).$type<ExportStatus>().notNull().default("pending"),
        requestedAt: timestamp("requested_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
        completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),
        snapshotAt: timestamp("snapshot_at", { withTimezone: true, mode: "date" }),
        artifact: jsonb("artifact").$type<Record<string, unknown>>(),
        failureCode: varchar("failure_code", { length: 32 })
    },
    table => [
        index("export_jobs_user_requested_idx").on(table.userId, table.requestedAt),
        index("export_jobs_status_requested_idx").on(table.status, table.requestedAt),
        check("export_jobs_status_check", sql`${table.status} in ('pending', 'processing', 'completed', 'failed')`)
    ]
);

export const auditEntries = pgTable(
    "audit_entries",
    {
        id: uuid("id").defaultRandom().primaryKey(),
        userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        action: varchar("action", { length: 32 }).$type<PrivacyAction>().notNull(),
        result: varchar("result", { length: 16 }).$type<PrivacyResult>().notNull(),
        occurredAt: timestamp("occurred_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
        counts: jsonb("counts").$type<Record<string, number>>().notNull(),
        previousHash: varchar("previous_hash", { length: 64 }),
        integrityHash: varchar("integrity_hash", { length: 64 })
    },
    table => [
        index("audit_entries_user_time_idx").on(table.userId, table.occurredAt),
        check("audit_entries_result_check", sql`${table.result} in ('success', 'failure')`),
        check("audit_entries_action_check", sql`${table.action} in ('export_requested', 'export_completed', 'export_failed', 'erasure_completed')`)
    ]
);
