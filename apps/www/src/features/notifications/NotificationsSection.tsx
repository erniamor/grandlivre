import { useSuspenseQuery } from "@tanstack/react-query";
import { HelpHint } from "@/features/help/HelpHint";
import { DeviceNotifications } from "@/features/notifications/DeviceNotifications";
import { NotificationPreferenceList } from "@/features/notifications/NotificationPreferenceList";
import { notificationsQueryOptions } from "@/features/notifications/notifications-query";
import { m } from "@/paraglide/messages";

/** The profile's notifications: this device, then what to be notified of. */
export function NotificationsSection() {
	const { data: settings } = useSuspenseQuery(notificationsQueryOptions());

	return (
		<section aria-labelledby="notifications-title" className="grid gap-4">
			<header className="grid gap-1">
				<div className="flex items-center gap-1">
					<h2
						id="notifications-title"
						className="font-heading font-semibold text-lg"
					>
						{m.notifications_title()}
					</h2>
					<HelpHint topic="notifications" />
				</div>
				<p className="text-muted-foreground text-sm">
					{m.notifications_intro()}
				</p>
			</header>
			<DeviceNotifications publicKey={settings.publicKey} />
			{settings.publicKey !== null && (
				<NotificationPreferenceList preferences={settings.preferences} />
			)}
		</section>
	);
}
