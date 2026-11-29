import { sendNotification, WebPushError } from "web-push";
import { env } from "@/env";

/** Where a device receives its notifications, as its browser gave it. */
export interface PushTarget {
	endpoint: string;
	p256dh: string;
	auth: string;
}

/**
 * What a device shows. No amount, no payee: a notification can show on a
 * locked screen, for anyone to read.
 */
export interface PushMessage {
	title: string;
	body: string;
	/** The page of the app the notification opens. */
	url: string;
	/** A notification of the same tag replaces the previous one on the device. */
	tag: string;
}

/** "gone": the device no longer receives anything, its subscription can go. */
export type PushOutcome = "sent" | "gone" | "failed";

export interface Pusher {
	/** The key devices subscribe with; null when nothing can be sent. */
	publicKey: string | null;
	send(target: PushTarget, message: PushMessage): Promise<PushOutcome>;
}

// How long a push service keeps a notification for a device that is off
const TIME_TO_LIVE_SECONDS = 24 * 60 * 60;

interface WebPusherOptions {
	publicKey: string;
	privateKey: string;
	/** A mailto: or https: address push services can reach. */
	subject: string;
	send?: typeof sendNotification;
}

/**
 * Sends notifications through each device's push service (Web Push, signed
 * with the VAPID keys). A failure is logged by its status only: the
 * endpoint names the device.
 */
export function createWebPusher({
	publicKey,
	privateKey,
	subject,
	send = sendNotification,
}: WebPusherOptions): Pusher {
	return {
		publicKey,
		async send(target, message) {
			try {
				await send(
					{
						endpoint: target.endpoint,
						keys: { p256dh: target.p256dh, auth: target.auth },
					},
					JSON.stringify(message),
					{
						vapidDetails: { subject, publicKey, privateKey },
						TTL: TIME_TO_LIVE_SECONDS,
					},
				);
				return "sent";
			} catch (error) {
				// 404 and 410: the subscription expired or was revoked
				if (
					error instanceof WebPushError &&
					(error.statusCode === 404 || error.statusCode === 410)
				) {
					return "gone";
				}
				console.error(
					`[push] Sending failed: ${error instanceof WebPushError ? error.statusCode : error instanceof Error ? error.name : "unknown error"}`,
				);
				return "failed";
			}
		},
	};
}

// Without VAPID keys: devices can't subscribe, so there is nothing to send to
const disabledPusher: Pusher = {
	publicKey: null,
	async send() {
		return "failed";
	},
};

/** Replaced in tests with `vi.spyOn(pusher, "send")`. */
export const pusher: Pusher =
	env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
		? createWebPusher({
				publicKey: env.VAPID_PUBLIC_KEY,
				privateKey: env.VAPID_PRIVATE_KEY,
				subject: env.VAPID_SUBJECT ?? env.APP_URL,
			})
		: disabledPusher;
