import type { Locale } from "@/lib/locale";
import type { PushMessage } from "@/lib/push";

// What each kind of notification says, in every supported locale. No
// amount, no payee: a notification can show on a locked screen.

const recurringPending: Record<Locale, (count: number) => string> = {
	en: (count) =>
		count === 1
			? "A recurring transaction is waiting for you to confirm it."
			: `${count} recurring transactions are waiting for you to confirm them.`,
	fr: (count) =>
		count === 1
			? "Une transaction récurrente attend votre confirmation."
			: `${count} transactions récurrentes attendent votre confirmation.`,
	es: (count) =>
		count === 1
			? "Una transacción recurrente espera tu confirmación."
			: `${count} transacciones recurrentes esperan tu confirmación.`,
};

/** The recurring transactions set aside for the member to confirm. */
export function recurringPendingMessage(
	locale: Locale,
	count: number,
): PushMessage {
	return {
		title: "Grand Livre",
		body: recurringPending[locale](count),
		url: "/recurring",
		tag: "recurring_pending",
	};
}

const statementReminder: Record<Locale, (accounts: string) => string> = {
	en: (accounts) => `Last month's statements are still to import: ${accounts}.`,
	fr: (accounts) =>
		`Les relevés du mois dernier sont encore à importer : ${accounts}.`,
	es: (accounts) =>
		`Los extractos del mes pasado aún están por importar: ${accounts}.`,
};

/**
 * The member's accounts whose statement is still to import, by name: an
 * account's name isn't sensitive, its figures are.
 */
export function statementReminderMessage(
	locale: Locale,
	accountNames: string[],
): PushMessage {
	const names = new Intl.ListFormat(locale, {
		style: "long",
		type: "conjunction",
	}).format(accountNames);
	return {
		title: "Grand Livre",
		body: statementReminder[locale](names),
		url: "/import",
		tag: "statement_reminder",
	};
}
