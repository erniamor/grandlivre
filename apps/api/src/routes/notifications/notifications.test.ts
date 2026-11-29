import { api, json } from "@test/helpers/api";
import { signInUser, type TestUser } from "@test/helpers/households";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { pushSubscriptions } from "@/db/schema";
import { type PushTarget, pusher } from "@/lib/push";
import { recurringPendingMessage } from "@/routes/notifications/notification-messages";
import { notifyUsers } from "@/routes/notifications/notifications.service";

const PUBLIC_KEY = "BPublicKeyForTheTests";

const device = (name: string, locale = "fr") => ({
	endpoint: `https://push.example.com/${name}`,
	keys: { p256dh: `p256dh-${name}`, auth: `auth-${name}` },
	locale,
});

const subscribe = (user: TestUser, body: unknown) =>
	api("/v1/notifications/subscriptions", {
		method: "POST",
		cookie: user.cookie,
		body,
	});

let sent: { endpoint: string; body: string }[];

beforeEach(() => {
	pusher.publicKey = PUBLIC_KEY;
	sent = [];
	vi.spyOn(pusher, "send").mockImplementation(async (target, message) => {
		sent.push({ endpoint: target.endpoint, body: message.body });
		return "sent";
	});
});

afterEach(() => {
	pusher.publicKey = null;
	vi.restoreAllMocks();
});

describe("GET /v1/notifications", () => {
	it("requires a session", async () => {
		expect((await api("/v1/notifications")).status).toBe(401);
	});

	it("gives the key to subscribe with, and every kind on by default", async () => {
		const alice = await signInUser("alice@example.com");

		const response = await api("/v1/notifications", { cookie: alice.cookie });

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			publicKey: PUBLIC_KEY,
			preferences: { recurring_pending: true, statement_reminder: true },
		});
	});

	it("tells there is no key when the API can't send any", async () => {
		pusher.publicKey = null;
		const alice = await signInUser("alice@example.com");

		const settings = await json<{ publicKey: string | null }>(
			await api("/v1/notifications", { cookie: alice.cookie }),
		);

		expect(settings.publicKey).toBeNull();
	});
});

describe("PATCH /v1/notifications/preferences", () => {
	it("keeps the member's choice, for them only", async () => {
		const alice = await signInUser("alice@example.com");
		const bob = await signInUser("bob@example.com");

		const off = await api("/v1/notifications/preferences", {
			method: "PATCH",
			cookie: alice.cookie,
			body: { recurring_pending: false },
		});
		const bobs = await api("/v1/notifications", { cookie: bob.cookie });

		expect(off.status).toBe(200);
		expect(await off.json()).toMatchObject({
			preferences: { recurring_pending: false },
		});
		expect(await bobs.json()).toMatchObject({
			preferences: { recurring_pending: true },
		});

		const on = await api("/v1/notifications/preferences", {
			method: "PATCH",
			cookie: alice.cookie,
			body: { recurring_pending: true },
		});
		expect(await on.json()).toMatchObject({
			preferences: { recurring_pending: true },
		});
	});

	it("rejects an unknown kind or nothing to change", async () => {
		const alice = await signInUser("alice@example.com");
		const patch = (body: unknown) =>
			api("/v1/notifications/preferences", {
				method: "PATCH",
				cookie: alice.cookie,
				body,
			});

		expect((await patch({ birthdays: true })).status).toBe(422);
		expect((await patch({})).status).toBe(422);
	});
});

describe("/v1/notifications/subscriptions", () => {
	it("keeps a device once, for whoever turned notifications on last", async () => {
		const alice = await signInUser("alice@example.com");
		const bob = await signInUser("bob@example.com");

		expect((await subscribe(alice, device("phone"))).status).toBe(204);
		expect((await subscribe(alice, device("phone", "en"))).status).toBe(204);
		expect((await subscribe(bob, device("phone"))).status).toBe(204);

		const rows = await db.select().from(pushSubscriptions);
		expect(rows).toMatchObject([
			{ userId: bob.id, endpoint: "https://push.example.com/phone" },
		]);
	});

	it("rejects a subscription that isn't a browser's", async () => {
		const alice = await signInUser("alice@example.com");

		const plain = await subscribe(alice, {
			...device("phone"),
			endpoint: "http://push.example.com/phone",
		});
		const extra = await subscribe(alice, { ...device("phone"), userId: "x" });
		const noKeys = await subscribe(alice, { ...device("phone"), keys: {} });

		expect([plain.status, extra.status, noKeys.status]).toEqual([
			422, 422, 422,
		]);
	});

	it("stops notifying a device, only the member's own", async () => {
		const alice = await signInUser("alice@example.com");
		const bob = await signInUser("bob@example.com");
		await subscribe(alice, device("phone"));
		const remove = (user: TestUser) =>
			api(
				`/v1/notifications/subscriptions?endpoint=${encodeURIComponent("https://push.example.com/phone")}`,
				{ method: "DELETE", cookie: user.cookie },
			);

		expect((await remove(bob)).status).toBe(204);
		expect(await db.select().from(pushSubscriptions)).toHaveLength(1);
		expect((await remove(alice)).status).toBe(204);
		expect(await db.select().from(pushSubscriptions)).toEqual([]);
	});

	it("requires a session", async () => {
		expect(
			(
				await api("/v1/notifications/subscriptions", {
					method: "POST",
					body: device("phone"),
				})
			).status,
		).toBe(401);
	});
});

describe("notifyUsers", () => {
	const pending = (userId: string, count = 1) => ({
		userId,
		message: (locale: "en" | "fr" | "es") =>
			recurringPendingMessage(locale, count),
	});

	it("sends to each device of the user, in its language", async () => {
		const alice = await signInUser("alice@example.com");
		await subscribe(alice, device("phone", "fr"));
		await subscribe(alice, device("laptop", "en"));

		const count = await notifyUsers(
			[pending(alice.id, 2)],
			"recurring_pending",
		);

		expect(count).toBe(2);
		expect(sent).toEqual(
			expect.arrayContaining([
				{
					endpoint: "https://push.example.com/phone",
					body: "2 transactions récurrentes attendent votre confirmation.",
				},
				{
					endpoint: "https://push.example.com/laptop",
					body: "2 recurring transactions are waiting for you to confirm them.",
				},
			]),
		);
	});

	it("leaves out a user who turned the kind off", async () => {
		const alice = await signInUser("alice@example.com");
		const bob = await signInUser("bob@example.com");
		await subscribe(alice, device("alice"));
		await subscribe(bob, device("bob"));
		await api("/v1/notifications/preferences", {
			method: "PATCH",
			cookie: bob.cookie,
			body: { recurring_pending: false },
		});

		await notifyUsers(
			[pending(alice.id), pending(bob.id)],
			"recurring_pending",
		);

		expect(sent.map((each) => each.endpoint)).toEqual([
			"https://push.example.com/alice",
		]);
	});

	it("forgets a device its push service no longer knows", async () => {
		const alice = await signInUser("alice@example.com");
		await subscribe(alice, device("old"));
		await subscribe(alice, device("new"));
		vi.mocked(pusher.send).mockImplementation(async (target: PushTarget) =>
			target.endpoint.endsWith("old") ? "gone" : "sent",
		);

		const count = await notifyUsers([pending(alice.id)], "recurring_pending");

		expect(count).toBe(1);
		expect(await db.select().from(pushSubscriptions)).toMatchObject([
			{ endpoint: "https://push.example.com/new" },
		]);
	});

	it("sends nothing when the API has no keys", async () => {
		const alice = await signInUser("alice@example.com");
		await subscribe(alice, device("phone"));
		pusher.publicKey = null;

		expect(await notifyUsers([pending(alice.id)], "recurring_pending")).toBe(0);
		expect(sent).toEqual([]);
	});
});
