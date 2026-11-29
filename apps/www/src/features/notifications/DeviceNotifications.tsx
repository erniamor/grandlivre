import { Button } from "@repo/ui";
import type { PushDeviceState } from "@/features/notifications/push-device";
import { usePushDevice } from "@/features/notifications/use-push-device";
import { m } from "@/paraglide/messages";

interface DeviceNotificationsProps {
	/** Null when the API can't send notifications. */
	publicKey: string | null;
}

function stateText(state: PushDeviceState): string {
	switch (state) {
		case "on":
			return m.notifications_device_on();
		case "off":
			return m.notifications_device_off();
		case "denied":
			return m.notifications_device_denied();
		case "install":
			return m.notifications_device_install();
		case "unsupported":
			return m.notifications_device_unsupported();
	}
}

/** Whether this device receives notifications, and the button to change it. */
export function DeviceNotifications({ publicKey }: DeviceNotificationsProps) {
	const device = usePushDevice(publicKey);

	if (publicKey === null) {
		return (
			<p className="text-muted-foreground text-sm">
				{m.notifications_unavailable()}
			</p>
		);
	}
	if (device.state === undefined) {
		return null;
	}
	return (
		<div className="grid gap-3">
			<p className="text-sm" role="status">
				{stateText(device.state)}
			</p>
			{device.state === "off" && (
				<Button
					className="justify-self-start"
					disabled={device.busy}
					onClick={device.enable}
				>
					{m.notifications_enable_button()}
				</Button>
			)}
			{device.state === "on" && (
				<Button
					variant="outline"
					className="justify-self-start"
					disabled={device.busy}
					onClick={device.disable}
				>
					{m.notifications_disable_button()}
				</Button>
			)}
		</div>
	);
}
