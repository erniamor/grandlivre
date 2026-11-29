import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatementReminderCard } from "@/features/imports/StatementReminderCard";
import { base, household } from "@/features/transactions/transaction-test-data";
import { setTestLocale } from "@/test/locale";
import { mockApi } from "@/test/mock-api";
import { renderWithRouter } from "@/test/render-with-router";

vi.mock("@/lib/api", () => ({ getApi: vi.fn() }));

const EVERYDAY = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const VISA = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";

function remind(accounts: unknown[]) {
	return mockApi((request) =>
		request.path === `${base}/imports/reminders`
			? { status: 200, body: { accounts } }
			: undefined,
	);
}

describe("StatementReminderCard", () => {
	it("lists the accounts still to import, each with the way to import it", async () => {
		remind([
			{ id: EVERYDAY, name: "Everyday", lastImportedOn: "2026-11-03" },
			{ id: VISA, name: "Visa", lastImportedOn: "2026-10-28" },
		]);

		renderWithRouter(<StatementReminderCard household={household} />);

		const card = within(
			await screen.findByRole("region", { name: "Statements to import" }),
		);
		expect(card.getByText("Everyday")).toBeVisible();
		expect(card.getByText("Last import: Nov 3, 2026")).toBeVisible();
		expect(
			card.getByRole("link", { name: "Import the statement of “Visa”" }),
		).toHaveAttribute("href", `/import?accountId=${VISA}`);
	});

	it("speaks the member's language", async () => {
		setTestLocale("fr");
		remind([{ id: EVERYDAY, name: "Courant", lastImportedOn: "2026-11-03" }]);

		renderWithRouter(<StatementReminderCard household={household} />);

		expect(
			await screen.findByRole("heading", { name: "Relevés à importer" }),
		).toBeVisible();
		expect(screen.getByText("Dernier import : 3 nov. 2026")).toBeVisible();
	});

	it("shows nothing once every statement is imported", async () => {
		const requests = remind([]);

		const { container } = renderWithRouter(
			<StatementReminderCard household={household} />,
		);

		await vi.waitFor(() => expect(requests).toHaveLength(1));
		// The answer read
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(container.querySelector("section")).toBeNull();
	});
});
