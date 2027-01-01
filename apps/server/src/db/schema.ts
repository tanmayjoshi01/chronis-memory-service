
import {
    pgTable,
    uuid,
    varchar,
    text,
    timestamp,
    index,
    uniqueIndex,
    boolean,
    bigint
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
