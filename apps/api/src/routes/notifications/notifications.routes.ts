import {
	pushSubscriptionInputSchema,
	updateNotificationPreferencesSchema,
} from "@repo/schemas";
import { Hono } from "hono";
import { validate } from "@/lib/validator";
import { type AuthVariables, requireAuth } from "@/middlewares/require-auth";
import { removeSubscriptionQuerySchema } from "@/routes/notifications/notifications.schemas";
import {
	getNotificationSettings,
	removeSubscription,
	saveSubscription,
	updateNotificationPreferences,
} from "@/routes/notifications/notifications.service";

// The signed-in user's notifications: their choices, and the devices they
// receive them on
export const notificationRoutes = new Hono<{ Variables: AuthVariables }>()
	.use(requireAuth)
	.get("/", async (c) =>
		c.json(await getNotificationSettings(c.get("user").id)),
	)
	.patch(
		"/preferences",
		validate("json", updateNotificationPreferencesSchema),
		async (c) =>
			c.json(
				await updateNotificationPreferences(
					c.get("user").id,
					c.req.valid("json"),
				),
			),
	)
	.post(
		"/subscriptions",
		validate("json", pushSubscriptionInputSchema),
		async (c) => {
			await saveSubscription(c.get("user").id, c.req.valid("json"));
			return c.body(null, 204);
		},
	)
	.delete(
		"/subscriptions",
		validate("query", removeSubscriptionQuerySchema),
		async (c) => {
			await removeSubscription(c.get("user").id, c.req.valid("query").endpoint);
			return c.body(null, 204);
		},
	);
