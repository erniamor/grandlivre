import type {
	NotificationSettings,
	UpdateNotificationPreferences,
} from "@repo/schemas";
import { toast } from "@repo/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { notificationsQueryKey } from "@/features/notifications/notifications-query";
import { getApi } from "@/lib/api";
import { actionErrorMessage } from "@/lib/error-messages";

/** Turns a kind of notification on or off, shown at once. */
export function useNotificationPreferences() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (changes: UpdateNotificationPreferences) =>
			getApi().notifications.updatePreferences(changes),
		onMutate: async (changes) => {
			await queryClient.cancelQueries({ queryKey: notificationsQueryKey });
			const before = queryClient.getQueryData<NotificationSettings>(
				notificationsQueryKey,
			);
			if (before) {
				queryClient.setQueryData<NotificationSettings>(notificationsQueryKey, {
					...before,
					preferences: { ...before.preferences, ...changes },
				});
			}
			return { before };
		},
		onSuccess: (settings) => {
			queryClient.setQueryData(notificationsQueryKey, settings);
		},
		onError: (error, _changes, context) => {
			if (context?.before) {
				queryClient.setQueryData(notificationsQueryKey, context.before);
			}
			toast.error(actionErrorMessage(error));
		},
	});
}
