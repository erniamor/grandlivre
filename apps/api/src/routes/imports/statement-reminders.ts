import type { StatementReminder } from "@repo/schemas";
import { and, asc, eq, isNull, max, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import {
	households,
	ledgerAccountHolders,
	ledgerAccounts,
	notificationLog,
	statementAccounts,
} from "@/db/schema";
import { todayIn } from "@/lib/dates";
import type { Locale } from "@/lib/locale";
import type { Viewer } from "@/routes/accounts/accounts.service";
import { statementReminderMessage } from "@/routes/notifications/notification-messages";
import { notifyUsers } from "@/routes/notifications/notifications.service";

/** The day of the month from which the statements still to import are told. */
export const STATEMENT_REMINDER_DAY = 5;

/**
 * Whether an account's statement is still to import on `today`: from the
 * 5th, when its last import came before the 1st of the month. Calendar days,
 * in its household's time zone.
 */
export function isStatementDue(today: string, lastImportedOn: string): boolean {
	const day = Number(today.slice(8, 10));
	return (
		day >= STATEMENT_REMINDER_DAY && lastImportedOn < `${today.slice(0, 7)}-01`
	);
}

interface ImportedAccount {
	userId: string;
	accountId: string;
	name: string;
	timeZone: string;
	lastImportedAt: Date;
}

/**
 * The accounts each holder has had a statement imported into, not archived,
 * with the last import of their statements (an account can have several,
 * a card renewed under a new number).
 */
async function importedAccounts(where?: SQL): Promise<ImportedAccount[]> {
	const rows = await db
		.select({
			userId: ledgerAccountHolders.userId,
			accountId: ledgerAccounts.id,
			name: ledgerAccounts.name,
			timeZone: households.timeZone,
			lastImportedAt: max(statementAccounts.lastImportedAt),
		})
		.from(statementAccounts)
		.innerJoin(
			ledgerAccounts,
			eq(ledgerAccounts.id, statementAccounts.accountId),
		)
		.innerJoin(households, eq(households.id, ledgerAccounts.householdId))
		.innerJoin(
			ledgerAccountHolders,
			eq(ledgerAccountHolders.accountId, ledgerAccounts.id),
		)
		.where(and(isNull(ledgerAccounts.archivedAt), where))
		.groupBy(
			ledgerAccountHolders.userId,
			ledgerAccounts.id,
			ledgerAccounts.name,
			households.timeZone,
		)
		.orderBy(asc(ledgerAccounts.name));
	return rows.flatMap((row) =>
		row.lastImportedAt ? [{ ...row, lastImportedAt: row.lastImportedAt }] : [],
	);
}

/** The member's accounts of the household whose statement is still to import. */
export async function statementReminders(
	viewer: Viewer,
	now: Date = new Date(),
): Promise<StatementReminder> {
	const accounts = await importedAccounts(
		and(
			eq(ledgerAccounts.householdId, viewer.membership.household.id),
			eq(ledgerAccountHolders.userId, viewer.userId),
		),
	);
	return {
		accounts: accounts.flatMap((account) => {
			const lastImportedOn = todayIn(account.timeZone, account.lastImportedAt);
			return isStatementDue(todayIn(account.timeZone, now), lastImportedOn)
				? [{ id: account.accountId, name: account.name, lastImportedOn }]
				: [];
		}),
	};
}

/**
 * Tells each holder, once a month, the accounts whose statement is still
 * to import, in every household of theirs. Returns how many members it
 * told; a member already told this month isn't told again.
 */
export async function runStatementReminders(
	now: Date = new Date(),
): Promise<number> {
	const due = new Map<string, { period: string; names: string[] }>();
	for (const account of await importedAccounts()) {
		const today = todayIn(account.timeZone, now);
		if (
			!isStatementDue(today, todayIn(account.timeZone, account.lastImportedAt))
		) {
			continue;
		}
		const entry = due.get(account.userId) ?? {
			period: today.slice(0, 7),
			names: [],
		};
		entry.names.push(account.name);
		due.set(account.userId, entry);
	}

	const notices = [];
	for (const [userId, { period, names }] of due) {
		// Kept before sending, so two runs at a time can't both send it
		const [first] = await db
			.insert(notificationLog)
			.values({ userId, kind: "statement_reminder", period })
			.onConflictDoNothing()
			.returning({ userId: notificationLog.userId });
		if (first) {
			notices.push({
				userId,
				message: (locale: Locale) => statementReminderMessage(locale, names),
			});
		}
	}
	await notifyUsers(notices, "statement_reminder");
	return notices.length;
}

/**
 * Runs `runStatementReminders()` now, then every `everyMs`, one run at a
 * time; a failure is logged and tried again on the next run. Returns what
 * stops it.
 */
export function startStatementReminderTimer(everyMs: number): () => void {
	let running = false;
	const run = async () => {
		if (running) {
			return;
		}
		running = true;
		try {
			await runStatementReminders();
		} catch (error) {
			console.error(
				`[statement-reminders] The run failed: ${error instanceof Error ? error.name : "unknown error"}`,
			);
		} finally {
			running = false;
		}
	};
	void run();
	const timer = setInterval(run, everyMs);
	// The timer alone doesn't keep the process up
	timer.unref();
	return () => clearInterval(timer);
}
