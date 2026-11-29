import type { HelpSectionId } from "@/features/help/help-sections";
import { m } from "@/paraglide/messages";

/** A notion explained where it shows: what its "?" is called, and what it says. */
export interface HelpTopic {
	/** The "?" button's name: "What is the visibility?". */
	label: () => string;
	title: () => string;
	text: () => string;
	/** The section of the help page that says more. */
	section: HelpSectionId;
}

const topic = (
	label: () => string,
	title: () => string,
	text: () => string,
	section: HelpSectionId,
): HelpTopic => ({ label, title, text, section });

/** The notions explained in place, with a "?". */
export const helpTopics = {
	quickEntry: topic(
		m.help_quick_entry_label,
		m.help_quick_entry_title,
		m.help_quick_entry_text,
		"quick-entry",
	),
	receiptScan: topic(
		m.help_receipt_scan_label,
		m.help_receipt_scan_title,
		m.help_receipt_scan_text,
		"quick-entry",
	),
	accountVisibility: topic(
		m.help_account_visibility_label,
		m.help_account_visibility_title,
		m.help_account_visibility_text,
		"accounts",
	),
	accountHolders: topic(
		m.help_account_holders_label,
		m.help_account_holders_title,
		m.help_account_holders_text,
		"accounts",
	),
	openingBalance: topic(
		m.help_opening_balance_label,
		m.help_opening_balance_title,
		m.help_opening_balance_text,
		"accounts",
	),
	amountOwed: topic(
		m.help_amount_owed_label,
		m.help_amount_owed_title,
		m.help_amount_owed_text,
		"accounts",
	),
	consolidatedView: topic(
		m.help_consolidated_view_label,
		m.help_consolidated_view_title,
		m.help_consolidated_view_text,
		"accounts",
	),
	transfer: topic(
		m.help_transfer_label,
		m.help_transfer_title,
		m.help_transfer_text,
		"transactions",
	),
	lines: topic(
		m.help_lines_label,
		m.help_lines_title,
		m.help_lines_text,
		"transactions",
	),
	adjustBalance: topic(
		m.help_adjust_balance_label,
		m.help_adjust_balance_title,
		m.help_adjust_balance_text,
		"accounts",
	),
	recurringMode: topic(
		m.help_recurring_mode_label,
		m.help_recurring_mode_title,
		m.help_recurring_mode_text,
		"recurring",
	),
	budgetPeriod: topic(
		m.help_budget_period_label,
		m.help_budget_period_title,
		m.help_budget_period_text,
		"budgets",
	),
	importKnown: topic(
		m.help_import_known_label,
		m.help_import_known_title,
		m.help_import_known_text,
		"imports",
	),
	importFile: topic(
		m.help_import_file_label,
		m.help_import_file_title,
		m.help_import_file_text,
		"imports",
	),
	sharingSplit: topic(
		m.help_sharing_split_label,
		m.help_sharing_split_title,
		m.help_sharing_split_text,
		"sharing",
	),
	notifications: topic(
		m.help_notifications_label,
		m.help_notifications_title,
		m.help_notifications_text,
		"app",
	),
} satisfies Record<string, HelpTopic>;

export type HelpTopicKey = keyof typeof helpTopics;
