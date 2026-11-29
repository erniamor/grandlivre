import { queryOptions } from "@tanstack/react-query";
import {
	currentSubscription,
	pushDeviceState,
	toSubscriptionInput,
} from "@/features/notifications/push-device";
import { getApi } from "@/lib/api";
import { getLocale } from "@/paraglide/runtime";

export const notificationsQueryKey = ["notifications"] as const;

/** The user's choices, and the key a device subscribes with. */
export function notificationsQueryOptions() {
	return queryOptions({
		queryKey: notificationsQueryKey,
		queryFn: ({ signal }) => getApi().notifications.get({ signal }),
	});
}

export const pushDeviceQueryKey = ["notifications", "device"] as const;

/**
 * Where this device stands, read from the browser only. A device that
 * receives notifications is saved again: the API may have forgotten it, or
 * its language changed since.
 */
export function pushDeviceQueryOptions() {
	return queryOptions({
		queryKey: pushDeviceQueryKey,
		queryFn: async () => {
			const state = await pushDeviceState(window);
			const subscription = state === "on" ? await currentSubscription() : null;
			const input = subscription
				? toSubscriptionInput(subscription, getLocale())
				: null;
			if (input) {
				await getApi().notifications.subscribe(input);
			}
			return state;
		},
		// The browser's permission only changes in its settings
		staleTime: Number.POSITIVE_INFINITY,
	});
}
