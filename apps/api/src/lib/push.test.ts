import { afterEach, describe, expect, it, vi } from "vitest";
import { WebPushError } from "web-push";
import { createWebPusher } from "@/lib/push";

const target = {
	endpoint: "https://push.example.com/phone",
	p256dh: "p256dh",
	auth: "auth",
};

const message = {
	title: "Grand Livre",
	body: "A recurring transaction is waiting for you to confirm it.",
	url: "/recurring",
	tag: "recurring_pending",
};

function pusherSending(send: () => Promise<unknown>) {
	const fake = vi.fn(send);
	const pusher = createWebPusher({
		publicKey: "public",
		privateKey: "private",
		subject: "mailto:admin@example.com",
		send: fake as never,
	});
	return { pusher, fake };
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("createWebPusher", () => {
	it("sends the message to the device, signed with the keys", async () => {
		const { pusher, fake } = pusherSending(async () => ({ statusCode: 201 }));

		expect(await pusher.send(target, message)).toBe("sent");
		expect(fake).toHaveBeenCalledWith(
			{ endpoint: target.endpoint, keys: { p256dh: "p256dh", auth: "auth" } },
			JSON.stringify(message),
			expect.objectContaining({
				vapidDetails: {
					subject: "mailto:admin@example.com",
					publicKey: "public",
					privateKey: "private",
				},
			}),
		);
	});

	it("tells a device that is gone", async () => {
		for (const status of [404, 410]) {
			const { pusher } = pusherSending(async () => {
				throw new WebPushError("Gone", status, {}, "", target.endpoint);
			});
			expect(await pusher.send(target, message)).toBe("gone");
		}
	});

	it("logs another failure by its status only", async () => {
		const log = vi.spyOn(console, "error").mockImplementation(() => {});
		const { pusher } = pusherSending(async () => {
			throw new WebPushError("Busy", 503, {}, "", target.endpoint);
		});

		expect(await pusher.send(target, message)).toBe("failed");
		expect(log).toHaveBeenCalledWith("[push] Sending failed: 503");
		expect(String(log.mock.calls)).not.toContain(target.endpoint);
	});
});
