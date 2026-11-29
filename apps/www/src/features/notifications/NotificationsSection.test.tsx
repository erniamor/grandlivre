import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationsSection } from "@/features/notifications/NotificationsSection";
import {
	pushDeviceState,
	subscribeDevice,
	unsubscribeDevice,
} from "@/features/notifications/push-device";
import { mockApi } from "@/test/mock-api";
import { renderWithRouter } from "@/test/render-with-router";

vi.mock("@/lib/api", () => ({ getApi: vi.fn() }));
// The browser's push manager, which jsdom doesn't have
vi.mock("@/features/notifications/push-device", async (importOriginal) => ({
	...(await importOriginal<
		typeof import("@/features/notifications/push-device")
	>()),
	pushDeviceState: vi.fn(),
	currentSubscription: vi.fn(async () => null),
	subscribeDevice: vi.fn(),
	unsubscribeDevice: vi.fn(),
}));

const ENDPOINT = "https://push.example.com/phone";

const settings = (publicKey: string | null, recurringPending = true) => ({
	status: 200,
	body: {
		publicKey,
		preferences: {
			recurring_pending: recurringPending,
			statement_reminder: true,
		},
	},
});

function answer(publicKey: string | null = "BKey") {
	return mockApi(({ method, path, body }) => {
		if (path === "/notifications") {
			return settings(publicKey);
		}
		if (path === "/notifications/preferences") {
			const { recurring_pending } = body as { recurring_pending: boolean };
			return settings(publicKey, recurring_pending);
		}
		if (path === "/notifications/subscriptions") {
			return method === "POST" || method === "DELETE"
				? { status: 204 }
				: undefined;
		}
		return undefined;
	});
}

beforeEach(() => {
	vi.mocked(pushDeviceState).mockResolvedValue("off");
});

afterEach(() => {
	vi.clearAllMocks();
});

describe("NotificationsSection", () => {
	it("turns notifications on for this device", async () => {
		const requests = answer();
		vi.mocked(subscribeDevice).mockResolvedValue({
			toJSON: () => ({
				endpoint: ENDPOINT,
				keys: { p256dh: "p256dh", auth: "auth" },
			}),
		} as unknown as PushSubscription);
		const user = userEvent.setup();
		renderWithRouter(<NotificationsSection />);

		expect(
			await screen.findByText(
				"This device doesn't receive your notifications.",
			),
		).toBeVisible();
		await user.click(
			screen.getByRole("button", { name: "Turn on on this device" }),
		);

		expect(
			await screen.findByText("This device receives your notifications."),
		).toBeVisible();
		expect(subscribeDevice).toHaveBeenCalledWith("BKey");
		expect(requests).toContainEqual({
			method: "POST",
			path: "/notifications/subscriptions",
			body: {
				endpoint: ENDPOINT,
				keys: { p256dh: "p256dh", auth: "auth" },
				locale: "en",
			},
		});
	});

	it("stays off when the member refuses in the browser's dialog", async () => {
		const requests = answer();
		vi.mocked(subscribeDevice).mockResolvedValue(null);
		const user = userEvent.setup();
		renderWithRouter(<NotificationsSection />);

		const turnOn = await screen.findByRole("button", {
			name: "Turn on on this device",
		});
		// What the browser says once the member refused
		vi.mocked(pushDeviceState).mockResolvedValue("denied");
		await user.click(turnOn);

		expect(
			await screen.findByText(/Notifications are blocked for Grand Livre/),
		).toBeVisible();
		expect(requests.filter(({ method }) => method === "POST")).toEqual([]);
	});

	it("turns them off for this device", async () => {
		const requests = answer();
		vi.mocked(pushDeviceState).mockResolvedValue("on");
		vi.mocked(unsubscribeDevice).mockResolvedValue(ENDPOINT);
		const user = userEvent.setup();
		renderWithRouter(<NotificationsSection />);

		await user.click(
			await screen.findByRole("button", { name: "Turn off on this device" }),
		);

		expect(
			await screen.findByText(
				"This device doesn't receive your notifications.",
			),
		).toBeVisible();
		expect(requests).toContainEqual({
			method: "DELETE",
			path: "/notifications/subscriptions",
			body: undefined,
		});
	});

	it("changes what the member is notified of", async () => {
		const requests = answer();
		const user = userEvent.setup();
		renderWithRouter(<NotificationsSection />);

		const kind = await screen.findByRole("checkbox", {
			name: "Recurring transactions to confirm",
		});
		expect(kind).toBeChecked();
		await user.click(kind);

		expect(kind).not.toBeChecked();
		expect(requests).toContainEqual({
			method: "PATCH",
			path: "/notifications/preferences",
			body: { recurring_pending: false },
		});
	});

	it("explains what an iPhone needs", async () => {
		answer();
		vi.mocked(pushDeviceState).mockResolvedValue("install");
		renderWithRouter(<NotificationsSection />);

		expect(
			await screen.findByText(/only the app installed on the home screen/),
		).toBeVisible();
		expect(screen.queryByRole("button", { name: /Turn on/ })).toBeNull();
	});

	it("says when the API can't send notifications", async () => {
		answer(null);
		renderWithRouter(<NotificationsSection />);

		expect(
			await screen.findByText("Notifications aren't available for now."),
		).toBeVisible();
		expect(screen.queryByRole("checkbox")).toBeNull();
	});
});
