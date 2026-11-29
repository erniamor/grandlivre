import {
	type NotificationSettings,
	notificationSettingsSchema,
	type PushSubscriptionInput,
	pushSubscriptionInputSchema,
	type UpdateNotificationPreferences,
	updateNotificationPreferencesSchema,
} from "@repo/schemas";
import { withQuery } from "../api/page";
import { type ApiClient, parseInput } from "../http/client";

/** The signed-in user's notifications: their choices and their devices. */
export function createNotificationsResource(client: ApiClient) {
	return {
		async get(
			options: { signal?: AbortSignal } = {},
		): Promise<NotificationSettings> {
			return client.request({
				path: "/notifications",
				response: notificationSettingsSchema,
				signal: options.signal,
			});
		},

		async updatePreferences(
			input: UpdateNotificationPreferences,
		): Promise<NotificationSettings> {
			return client.request({
				method: "PATCH",
				path: "/notifications/preferences",
				body: parseInput(updateNotificationPreferencesSchema, input),
				response: notificationSettingsSchema,
			});
		},

		/** Notifies the user on this device; saving it again changes nothing. */
		async subscribe(input: PushSubscriptionInput): Promise<void> {
			await client.request({
				method: "POST",
				path: "/notifications/subscriptions",
				body: parseInput(pushSubscriptionInputSchema, input),
			});
		},

		/** Stops notifying the user on the device of this endpoint. */
		async unsubscribe(endpoint: string): Promise<void> {
			await client.request({
				method: "DELETE",
				path: withQuery("/notifications/subscriptions", { endpoint }),
			});
		},
	};
}

export type NotificationsResource = ReturnType<
	typeof createNotificationsResource
>;
