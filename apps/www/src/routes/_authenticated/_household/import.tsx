import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { accountsQueryOptions } from "@/features/accounts/accounts-query";
import { ImportPage } from "@/features/imports/ImportPage";
import { importsQueryOptions } from "@/features/imports/imports-query";
import { tagsQueryOptions } from "@/features/tags/tags-query";
import { redirectSearchSchema } from "@/lib/redirect";

const importSearchSchema = redirectSearchSchema.extend({
	/** The account the page was opened from. */
	accountId: z.uuid().optional().catch(undefined),
	/** Opened by sharing a statement to the installed app (public/sw.js). */
	shared: z.literal(1).optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/_household/import")({
	validateSearch: importSearchSchema,
	loader: async ({ context }) => {
		const { household, queryClient } = context;
		await Promise.all([
			queryClient.ensureQueryData(accountsQueryOptions(household.id)),
			queryClient.ensureQueryData(tagsQueryOptions(household.id)),
			queryClient.ensureQueryData(importsQueryOptions(household.id)),
		]);
	},
	component: ImportRoute,
});

function ImportRoute() {
	const { household } = Route.useRouteContext();
	const { accountId, redirect, shared } = Route.useSearch();
	const navigate = useNavigate({ from: Route.fullPath });

	return (
		<ImportPage
			household={household}
			fromAccountId={accountId}
			returnTo={redirect}
			shared={shared === 1}
			// Taken: reloading the page won't look for it again
			onSharedTaken={() =>
				navigate({
					search: (search) => ({ ...search, shared: undefined }),
					replace: true,
				})
			}
		/>
	);
}
