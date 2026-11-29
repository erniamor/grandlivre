import type { Account, Tag, Transaction } from "@repo/schemas";
import { cn } from "@repo/ui";
import { Link } from "@tanstack/react-router";
import { sensitiveClass } from "@/components/sensitive";
import {
	transactionDirection,
	transactionTagNames,
} from "@/features/transactions/transaction-view";
import { formatAmount } from "@/lib/money";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

interface TransactionItemProps {
	transaction: Transaction;
	accounts: Account[];
	tags: Tag[];
	currency: string;
	/** The account the list is about: a transfer then leaves it or enters it. */
	accountId?: string;
	/** Links the transaction to its page. */
	linked?: boolean;
}

const typeLabels = {
	expense: m.transaction_type_expense,
	income: m.transaction_type_income,
	transfer: m.transaction_type_transfer,
};

/** One transaction: who or what, where, its categories and its amount. */
export function TransactionItem({
	transaction,
	accounts,
	tags,
	currency,
	accountId,
	linked = false,
}: TransactionItemProps) {
	const locale = getLocale();
	const nameOf = (id: string | null) =>
		accounts.find((account) => account.id === id)?.name ??
		m.transaction_unknown_account();
	const direction = transactionDirection(transaction, accountId);
	// An adjustment has no payee: it is the gap with what was really there
	const title =
		transaction.payee ??
		(transaction.origin === "adjustment"
			? m.transaction_adjustment()
			: typeLabels[transaction.type]());
	const isTransfer = transaction.type === "transfer";
	const untaggedName = transaction.undetermined
		? m.transaction_undetermined()
		: m.transaction_uncategorized();
	const tagNames = transactionTagNames(transaction, tags, locale).map(
		(name) => name ?? untaggedName,
	);
	const details = isTransfer
		? [
				m.transaction_transfer_accounts({
					from: nameOf(transaction.accountId),
					to: nameOf(transaction.toAccountId),
				}),
			]
		: [...tagNames, nameOf(transaction.accountId)];

	return (
		<li
			className={cn(
				"flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-card p-4 text-card-foreground",
				// The whole card opens the transaction, and shows the link's focus
				linked &&
					"relative transition-colors hover:bg-muted/50 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-ring has-[a:focus-visible]:outline-offset-2",
			)}
		>
			<div className="grid min-w-40 flex-1 gap-0.5">
				<p className={cn("break-words font-medium", sensitiveClass)}>
					{linked ? (
						<Link
							to="/transactions/$transactionId"
							params={{ transactionId: transaction.id }}
							// Stretched over the card, so a tap anywhere on it follows the link
							className="underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-lg hover:underline"
						>
							{title}
						</Link>
					) : (
						title
					)}
				</p>
				<p className="break-words text-muted-foreground text-sm">
					{details.join(" · ")}
				</p>
				{transaction.note && (
					<p
						className={cn(
							"break-words text-muted-foreground text-sm",
							sensitiveClass,
						)}
					>
						{transaction.note}
					</p>
				)}
			</div>
			<span
				className={cn(
					sensitiveClass,
					"whitespace-nowrap font-medium tabular-nums",
					// Money coming in stands out; a transfer between accounts doesn't
					direction === 1 && "text-primary",
					direction === 0 && "text-muted-foreground",
				)}
			>
				{formatAmount(transaction.amount * (direction || 1), currency, locale, {
					signed: direction !== 0,
				})}
			</span>
		</li>
	);
}
