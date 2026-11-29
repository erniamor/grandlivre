import { toast } from "@repo/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	pushDeviceQueryKey,
	pushDeviceQueryOptions,
} from "@/features/notifications/notifications-query";
import {
	type PushDeviceState,
	pushDeviceState,
	subscribeDevice,
	toSubscriptionInput,
	unsubscribeDevice,
} from "@/features/notifications/push-device";
import { getApi } from "@/lib/api";
import { actionErrorMessage } from "@/lib/error-messages";
import { getLocale } from "@/paraglide/runtime";

/**
 * Notifications on this device: where it stands (undefined until the
 * browser tells), and turning them on or off.
 */
export function usePushDevice(publicKey: string | null) {
	const queryClient = useQueryClient();
	const device = useQuery({
		...pushDeviceQueryOptions(),
		enabled: typeof window !== "undefined",
	});
	const setState = (state: PushDeviceState) =>
		queryClient.setQueryData(pushDeviceQueryKey, state);

	const enable = useMutation({
		mutationFn: async (): Promise<PushDeviceState> => {
			if (!publicKey) {
				return "unsupported";
			}
			const subscription = await subscribeDevice(publicKey);
			const input = subscription
				? toSubscriptionInput(subscription, getLocale())
				: null;
			if (!input) {
				// Refused in the browser's dialog, or closed
				return pushDeviceState(window);
			}
			await getApi().notifications.subscribe(input);
			return "on";
		},
		onSuccess: setState,
		onError: (error) => toast.error(actionErrorMessage(error)),
	});

	const disable = useMutation({
		mutationFn: async (): Promise<PushDeviceState> => {
			const endpoint = await unsubscribeDevice();
			if (endpoint) {
				await getApi().notifications.unsubscribe(endpoint);
			}
			return "off";
		},
		onSuccess: setState,
		onError: (error) => toast.error(actionErrorMessage(error)),
	});

	return {
		state: device.data,
		enable: () => enable.mutate(),
		disable: () => disable.mutate(),
		busy: enable.isPending || disable.isPending,
	};
}
