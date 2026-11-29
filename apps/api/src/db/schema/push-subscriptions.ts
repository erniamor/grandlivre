import { LOCALES } from "@repo/schemas";
import { index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, id } from "@/db/schema/columns";
import { users } from "@/db/schema/users";

// A device a user receives notifications on: what its browser gave when they
// turned them on there, and the language its notifications are written in.
// A device belongs to whoever turned them on last; it goes when its push
// service says it is no longer there.
export const pushSubscriptions = pgTable(
	"push_subscriptions",
	{
		id: id(),
		userId: uuid()
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		endpoint: text().notNull().unique(),
		p256dh: text().notNull(),
		auth: text().notNull(),
		locale: text({ enum: LOCALES }).notNull(),
		createdAt: createdAt(),
	},
	(table) => [index().on(table.userId)],
);
