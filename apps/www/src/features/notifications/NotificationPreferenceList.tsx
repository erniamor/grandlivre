import {
	NOTIFICATION_KINDS,
	type NotificationKind,
	type NotificationPreferences,
} from "@repo/schemas";
import { Checkbox, Label } from "@repo/ui";
import { useId } from "react";
import { useNotificationPreferences } from "@/features/notifications/use-notification-preferences";
import { m } from "@/paraglide/messages";

interface NotificationPreferenceListProps {
	preferences: NotificationPreferences;
}

const kindLabels: Record<NotificationKind, () => string> = {
	recurring_pending: m.notification_kind_recurring_pending,
	statement_reminder: m.notification_kind_statement_reminder,
};

const kindHints: Record<NotificationKind, () => string> = {
	recurring_pending: m.notification_kind_recurring_pending_hint,
	statement_reminder: m.notification_kind_statement_reminder_hint,
};

/** What the member wants to be notified of, on every device. */
export function NotificationPreferenceList({
	preferences,
}: NotificationPreferenceListProps) {
	const id = useId();
	const update = useNotificationPreferences();

	return (
		<fieldset className="grid gap-3">
			<legend className="mb-1 font-medium text-sm">
				{m.notifications_kinds_legend()}
			</legend>
			{NOTIFICATION_KINDS.map((kind) => (
				<div key={kind} className="flex items-start gap-3">
					<Checkbox
						id={`${id}-${kind}`}
						checked={preferences[kind]}
						onCheckedChange={(checked) =>
							update.mutate({ [kind]: checked === true })
						}
					/>
					<div className="grid gap-1">
						<Label htmlFor={`${id}-${kind}`}>{kindLabels[kind]()}</Label>
						<p className="text-muted-foreground text-sm">{kindHints[kind]()}</p>
					</div>
				</div>
			))}
			<p className="text-muted-foreground text-sm">
				{m.notifications_kinds_hint()}
			</p>
		</fieldset>
	);
}
