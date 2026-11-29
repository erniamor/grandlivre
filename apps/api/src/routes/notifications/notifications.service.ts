import {
	NOTIFICATION_KINDS,
	type NotificationKind,
	type NotificationPreferences,
	type NotificationSettings,
	type PushSubscriptionInput,
	type UpdateNotificationPreferences,
} from "@repo/schemas";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { notificationPreferences, pushSubscriptions } from "@/db/schema";
import type { Locale } from "@/lib/locale";
import { type PushMessage, pusher } from "@/lib/push";

/** What the member wants to be notified of: everything not turned off. */
async function preferencesOf(userId: string): Promise<NotificationPreferences> {
	const rows = await db
		.select({
			kind: notificationPreferences.kind,
			enabled: notificationPreferences.enabled,
		})
		.from(notificationPreferences)
		.where(eq(notificationPreferences.userId, userId));
	const chosen = new Map(rows.map((row) => [row.kind, row.enabled]));
	return Object.fromEntries(
		NOTIFICATION_KINDS.map((kind) => [kind, chosen.get(kind) ?? true]),
	) as NotificationPreferences;
}

export async function getNotificationSettings(
	userId: string,
): Promise<NotificationSettings> {
	return {
		publicKey: pusher.publicKey,
		preferences: await preferencesOf(userId),
	};
}

export async function updateNotificationPreferences(
	userId: string,
	changes: UpdateNotificationPreferences,
): Promise<NotificationSettings> {
	const rows = NOTIFICATION_KINDS.flatMap((kind) => {
		const enabled = changes[kind];
		return enabled === undefined ? [] : [{ userId, kind, enabled }];
	});
	await db
		.insert(notificationPreferences)
		.values(rows)
		.onConflictDoUpdate({
			target: [notificationPreferences.userId, notificationPreferences.kind],
			// The value proposed for each row
			set: { enabled: sql`excluded.enabled`, updatedAt: new Date() },
		});
	return getNotificationSettings(userId);
}

/**
 * Keeps the device's subscription, for the member: a device another user
 * turned notifications on before now goes to them.
 */
export async function saveSubscription(
	userId: string,
	input: PushSubscriptionInput,
): Promise<void> {
	const values = {
		userId,
		p256dh: input.keys.p256dh,
		auth: input.keys.auth,
		locale: input.locale,
	};
	await db
		.insert(pushSubscriptions)
		.values({ endpoint: input.endpoint, ...values })
		.onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values });
}

/** Stops notifying the member on the device; nothing happens if it wasn't theirs. */
export async function removeSubscription(
	userId: string,
	endpoint: string,
): Promise<void> {
	await db
		.delete(pushSubscriptions)
		.where(
			and(
				eq(pushSubscriptions.userId, userId),
				eq(pushSubscriptions.endpoint, endpoint),
			),
		);
}

/**
 * Notifies each user on all their devices, in each device's language,
 * unless they turned this kind off. A device its push service no longer
 * knows is forgotten. Returns how many devices it was sent to; a failure
 * never fails the caller.
 */
export async function notifyUsers(
	notices: { userId: string; message: (locale: Locale) => PushMessage }[],
	kind: NotificationKind,
): Promise<number> {
	if (notices.length === 0 || pusher.publicKey === null) {
		return 0;
	}
	const userIds = notices.map((notice) => notice.userId);
	const [turnedOff, devices] = await Promise.all([
		db
			.select({ userId: notificationPreferences.userId })
			.from(notificationPreferences)
			.where(
				and(
					inArray(notificationPreferences.userId, userIds),
					eq(notificationPreferences.kind, kind),
					eq(notificationPreferences.enabled, false),
				),
			),
		db
			.select()
			.from(pushSubscriptions)
			.where(inArray(pushSubscriptions.userId, userIds)),
	]);
	const off = new Set(turnedOff.map((row) => row.userId));
	const messageOf = new Map(
		notices.map((notice) => [notice.userId, notice.message]),
	);

	const outcomes = await Promise.all(
		devices
			.filter((device) => !off.has(device.userId))
			.map(async (device) => {
				const message = messageOf.get(device.userId);
				if (!message) {
					return "failed" as const;
				}
				const outcome = await pusher.send(device, message(device.locale));
				if (outcome === "gone") {
					await db
						.delete(pushSubscriptions)
						.where(eq(pushSubscriptions.id, device.id));
				}
				return outcome;
			}),
	);
	return outcomes.filter((outcome) => outcome === "sent").length;
}
