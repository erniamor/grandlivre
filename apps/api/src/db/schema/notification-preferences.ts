import { NOTIFICATION_KINDS } from "@repo/schemas";
import { boolean, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { updatedAt } from "@/db/schema/columns";
import { users } from "@/db/schema/users";

// A kind of notification a user turned on or off; without a row, it is on.
export const notificationPreferences = pgTable(
	"notification_preferences",
	{
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		kind: text({ enum: NOTIFICATION_KINDS }).notNull(),
		enabled: boolean().notNull(),
		updatedAt: updatedAt(),
	},
	(table) => [primaryKey({ columns: [table.userId, table.kind] })],
);
