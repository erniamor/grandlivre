import { createFileRoute } from "@tanstack/react-router";
import { notificationsQueryOptions } from "@/features/notifications/notifications-query";
import { ProfilePage } from "@/features/profile/ProfilePage";

export const Route = createFileRoute("/_authenticated/profile")({
	loader: ({ context }) =>
		context.queryClient.ensureQueryData(notificationsQueryOptions()),
	component: ProfileRoute,
});

function ProfileRoute() {
	const { me } = Route.useRouteContext();
	return <ProfilePage me={me} />;
}
