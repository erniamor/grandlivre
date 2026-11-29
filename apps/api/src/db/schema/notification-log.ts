import { NOTIFICATION_KINDS } from "@repo/schemas";
import { pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "@/db/schema/columns";
import { users } from "@/db/schema/users";

// A notification sent once per period (a month: "2026-12"), so it is never
// sent twice, the API restarted or two runs at a time. Kept before sending:
// a notification lost is better than one repeated.
export const notificationLog = pgTable(
	"notification_log",
	{
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		kind: text({ enum: NOTIFICATION_KINDS }).notNull(),
		period: text().notNull(),
		createdAt: createdAt(),
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.kind, table.period] }),
	],
);
