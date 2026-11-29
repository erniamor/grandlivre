import { describe, expect, it } from "vitest";
import {
	decodeKey,
	pushDeviceState,
	toSubscriptionInput,
} from "@/features/notifications/push-device";

const ANDROID = "Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)";

interface FakeDevice {
	userAgent?: string;
	standalone?: boolean;
	push?: boolean;
	worker?: boolean;
	permission?: NotificationPermission;
	subscribed?: boolean;
}

/** A browser window as far as notifications go. */
function fakeWindow({
	userAgent = ANDROID,
	standalone = false,
	push = true,
	worker = true,
	permission = "default",
	subscribed = false,
}: FakeDevice): Window {
	const registration = {
		pushManager: {
			getSubscription: async () => (subscribed ? { endpoint: "x" } : null),
		},
	};
	return {
		matchMedia: () => ({ matches: standalone }),
		navigator: {
			userAgent,
			maxTouchPoints: 5,
			...(push
				? {
						serviceWorker: {
							getRegistration: async () => (worker ? registration : undefined),
						},
					}
				: {}),
		},
		...(push ? { PushManager: {}, Notification: { permission } } : {}),
	} as unknown as Window;
}

describe("pushDeviceState", () => {
	it("is off until the member turns notifications on", async () => {
		expect(await pushDeviceState(fakeWindow({}))).toBe("off");
		expect(await pushDeviceState(fakeWindow({ permission: "granted" }))).toBe(
			"off",
		);
	});

	it("is on with the permission and a subscription", async () => {
		expect(
			await pushDeviceState(
				fakeWindow({ permission: "granted", subscribed: true }),
			),
		).toBe("on");
	});

	it("tells notifications blocked in the browser", async () => {
		expect(await pushDeviceState(fakeWindow({ permission: "denied" }))).toBe(
			"denied",
		);
	});

	it("asks for the app installed on an iPhone", async () => {
		expect(await pushDeviceState(fakeWindow({ userAgent: IPHONE }))).toBe(
			"install",
		);
		expect(
			await pushDeviceState(
				fakeWindow({ userAgent: IPHONE, standalone: true }),
			),
		).toBe("off");
	});

	it("is unsupported without push or without a service worker", async () => {
		expect(await pushDeviceState(fakeWindow({ push: false }))).toBe(
			"unsupported",
		);
		expect(await pushDeviceState(fakeWindow({ worker: false }))).toBe(
			"unsupported",
		);
	});
});

describe("decodeKey", () => {
	it("reads base64url text, padded or not", () => {
		expect([...decodeKey("-_8")]).toEqual([251, 255]);
		expect([...decodeKey("AQID")]).toEqual([1, 2, 3]);
	});
});

describe("toSubscriptionInput", () => {
	const subscription = (json: PushSubscriptionJSON) =>
		({ toJSON: () => json }) as PushSubscription;

	it("keeps the endpoint, the keys and the language", () => {
		expect(
			toSubscriptionInput(
				subscription({
					endpoint: "https://push.example.com/1",
					expirationTime: null,
					keys: { p256dh: "p", auth: "a" },
				}),
				"fr",
			),
		).toEqual({
			endpoint: "https://push.example.com/1",
			keys: { p256dh: "p", auth: "a" },
			locale: "fr",
		});
	});

	it("is null without its keys", () => {
		expect(
			toSubscriptionInput(
				subscription({ endpoint: "https://push.example.com/1" }),
				"en",
			),
		).toBeNull();
	});
});
