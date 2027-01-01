
import {
    pgTable,
    uuid,
    varchar,
    text,
    timestamp,
    index,
    uniqueIndex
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
