import type { Locale, PushSubscriptionInput } from "@repo/schemas";
import { isIos, isStandalone } from "@/features/pwa/platform";

/**
 * Where this device stands for notifications:
 * - "unsupported": the browser can't receive any, or the app has no service
 *   worker (a development server);
 * - "install": an iPhone or iPad, which only notifies the app installed on
 *   the home screen;
 * - "denied": the member blocked them for the site, in the browser's settings;
 * - "off" or "on": for the member to choose.
 */
export type PushDeviceState =
	| "unsupported"
	| "install"
	| "denied"
	| "off"
	| "on";

function hasPush(win: Window): boolean {
	return (
		"serviceWorker" in win.navigator &&
		"PushManager" in win &&
		"Notification" in win
	);
}

/**
 * The device's subscription, if it receives notifications: saved again when
 * the page opens, its language may have changed.
 */
export async function currentSubscription(
	nav: Navigator = navigator,
): Promise<PushSubscription | null> {
	const registration = await nav.serviceWorker.getRegistration();
	return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function pushDeviceState(win: Window): Promise<PushDeviceState> {
	if (isIos(win.navigator) && !isStandalone(win)) {
		return "install";
	}
	if (!hasPush(win) || !(await win.navigator.serviceWorker.getRegistration())) {
		return "unsupported";
	}
	const { permission } = (win as Window & typeof globalThis).Notification;
	if (permission === "denied") {
		return "denied";
	}
	return permission === "granted" && (await currentSubscription(win.navigator))
		? "on"
		: "off";
}

/** The key as the push manager wants it: the bytes of its base64url text. */
export function decodeKey(base64url: string): Uint8Array<ArrayBuffer> {
	const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
	const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
	const text = atob(padded);
	const bytes = new Uint8Array(new ArrayBuffer(text.length));
	for (let index = 0; index < text.length; index += 1) {
		bytes[index] = text.charCodeAt(index);
	}
	return bytes;
}

/** What the API keeps of a subscription. */
export function toSubscriptionInput(
	subscription: PushSubscription,
	locale: Locale,
): PushSubscriptionInput | null {
	const { endpoint, keys } = subscription.toJSON();
	if (!endpoint || !keys?.p256dh || !keys.auth) {
		return null;
	}
	return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth }, locale };
}

/**
 * Asks the browser's permission, then subscribes the device with the API's
 * key. Null when the member refused.
 */
export async function subscribeDevice(
	publicKey: string,
): Promise<PushSubscription | null> {
	if ((await Notification.requestPermission()) !== "granted") {
		return null;
	}
	const registration = await navigator.serviceWorker.ready;
	const existing = await registration.pushManager.getSubscription();
	return (
		existing ??
		registration.pushManager.subscribe({
			userVisibleOnly: true,
			applicationServerKey: decodeKey(publicKey),
		})
	);
}

/** Ends the device's subscription; returns its endpoint, to tell the API. */
export async function unsubscribeDevice(): Promise<string | null> {
	const subscription = await currentSubscription();
	if (!subscription) {
		return null;
	}
	await subscription.unsubscribe();
	return subscription.endpoint;
}
