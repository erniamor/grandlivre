import { describe, expect, it } from "vitest";
import { ValidationError } from "../errors";
import { fakeApi } from "../test/fake-fetch";

const settings = {
	publicKey: "BPublicKey",
	preferences: { recurring_pending: true, statement_reminder: true },
};

const device = {
	endpoint: "https://push.example.com/phone",
	keys: { p256dh: "p256dh", auth: "auth" },
	locale: "fr" as const,
};

describe("notifications", () => {
	it("gets the member's settings", async () => {
		const { api, requests } = fakeApi(200, settings);

		expect(await api.notifications.get()).toEqual(settings);
		expect(requests[0]).toMatchObject({
			url: "http://api.test/v1/notifications",
			method: "GET",
		});
	});

	it("changes a preference", async () => {
		const { api, requests } = fakeApi(200, settings);

		await api.notifications.updatePreferences({ recurring_pending: false });

		expect(requests[0]).toMatchObject({
			url: "http://api.test/v1/notifications/preferences",
			method: "PATCH",
			body: { recurring_pending: false },
		});
	});

	it("subscribes the device", async () => {
		const { api, requests } = fakeApi(204);

		await api.notifications.subscribe(device);

		expect(requests[0]).toMatchObject({
			url: "http://api.test/v1/notifications/subscriptions",
			method: "POST",
			body: device,
		});
	});

	it("rejects a subscription that isn't a browser's before sending", async () => {
		const { api, fetch } = fakeApi(204);

		await expect(
			api.notifications.subscribe({ ...device, endpoint: "not a url" }),
		).rejects.toBeInstanceOf(ValidationError);
		expect(fetch).not.toHaveBeenCalled();
	});

	it("unsubscribes the device by its endpoint", async () => {
		const { api, requests } = fakeApi(204);

		await api.notifications.unsubscribe(device.endpoint);

		expect(requests[0]).toMatchObject({
			url: `http://api.test/v1/notifications/subscriptions?endpoint=${encodeURIComponent(device.endpoint)}`,
			method: "DELETE",
		});
	});
});
