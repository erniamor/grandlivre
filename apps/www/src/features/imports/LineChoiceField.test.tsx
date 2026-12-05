import type { StatementPreviewLine } from "@repo/schemas";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LineChoiceField } from "@/features/imports/LineChoiceField";

const line: StatementPreviewLine = {
	externalId: "in-0",
	date: "2026-10-01",
	amount: 250_00,
	description: "Virement de Bob",
	payee: "Bob",
	status: "new",
	match: null,
	occurrence: null,
	suggestion: null,
	pair: null,
};

const OTHERS_HIDDEN =
	"Only your accounts are listed. Money from another member's account: skip this line, it will join their transfer once they import their statement.";

function renderField(othersHidden: boolean) {
	render(
		<LineChoiceField
			line={line}
			choice={{
				action: "transfer",
				accountId: null,
			}}
			holds
			pairName={null}
			matchAccountName={null}
			transferAccounts={[]}
			othersHidden={othersHidden}
			tagTree={[]}
			onChange={() => {}}
		/>,
	);
}

describe("LineChoiceField", () => {
	it("says why another member's account isn't offered for money come in", () => {
		renderField(true);

		expect(
			screen.getByRole("combobox", { name: "Transfer from" }),
		).toBeVisible();
		expect(screen.getByText(OTHERS_HIDDEN)).toBeVisible();
	});

	it("says nothing when no account is left out", () => {
		renderField(false);

		expect(screen.queryByText(OTHERS_HIDDEN)).toBeNull();
	});
});
