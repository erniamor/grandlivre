import { z } from "zod";
import { localeSchema } from "./common";

/**
 * What a member can be notified of on their devices, each turned on or off
 * by them: on until they turn it off.
 */
export const NOTIFICATION_KINDS = [
	"recurring_pending",
	"statement_reminder",
] as const;

export const notificationKindSchema = z.enum(NOTIFICATION_KINDS);

export type NotificationKind = z.infer<typeof notificationKindSchema>;

// The keys a browser's push subscription gives, base64url encoded
const pushKeySchema = z
	.string()
	.min(1)
	.max(256)
	.regex(/^[A-Za-z0-9_-]+=*$/);

/**
 * A device's push subscription, as the browser gives it (`toJSON()`), and
 * the language its notifications are written in.
 */
export const pushSubscriptionInputSchema = z.strictObject({
	endpoint: z.url({ protocol: /^https$/ }).max(2048),
	keys: z.strictObject({ p256dh: pushKeySchema, auth: pushKeySchema }),
	locale: localeSchema,
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionInputSchema>;

/** Which kinds of notification the member wants. */
export const notificationPreferencesSchema = z.record(
	notificationKindSchema,
	z.boolean(),
);

export type NotificationPreferences = z.infer<
	typeof notificationPreferencesSchema
>;

/** Some of the member's choices, the others left as they are. */
export const updateNotificationPreferencesSchema = z
	.partialRecord(notificationKindSchema, z.boolean())
	.refine((value) => Object.keys(value).length > 0);

export type UpdateNotificationPreferences = z.infer<
	typeof updateNotificationPreferencesSchema
>;

/**
 * The member's notifications: the key a device subscribes with (null when
 * the API can't send any), and what they want to be notified of.
 */
export const notificationSettingsSchema = z.object({
	publicKey: z.string().nullable(),
	preferences: notificationPreferencesSchema,
});

export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;
