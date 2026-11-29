import type { Household } from "@repo/schemas";
import { cn } from "@repo/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { cardClass } from "@/components/card-styles";
import { statementRemindersQueryOptions } from "@/features/imports/imports-query";
import { formatShortDay } from "@/lib/dates";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

interface StatementReminderCardProps {
	household: Household;
}

/**
 * The member's accounts whose statement is still to import this month, each
 * with the way to import it. Nothing shows when none is left.
 */
export function StatementReminderCard({
	household,
}: StatementReminderCardProps) {
	const { data } = useSuspenseQuery(
		statementRemindersQueryOptions(household.id),
	);
	const titleId = useId();
	const locale = getLocale();

	if (data.accounts.length === 0) {
		return null;
	}

	return (
		<section aria-labelledby={titleId} className={cn("grid gap-3", cardClass)}>
			<div className="grid gap-1">
				<h2 id={titleId} className="font-heading font-semibold text-lg">
					{m.statement_reminder_title()}
				</h2>
				<p className="text-muted-foreground text-sm">
					{m.statement_reminder_text()}
				</p>
			</div>
			<ul className="grid gap-2">
				{data.accounts.map((account) => (
					<li
						key={account.id}
						className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"
					>
						<span className="grid">
							<span className="font-medium">{account.name}</span>
							<span className="text-muted-foreground text-sm">
								{m.statement_reminder_last({
									day: formatShortDay(account.lastImportedOn, locale),
								})}
							</span>
						</span>
						<Link
							to="/import"
							search={{ accountId: account.id }}
							aria-label={m.statement_reminder_import_label({
								name: account.name,
							})}
							className="rounded-sm text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
						>
							{m.statement_reminder_import()}
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}
