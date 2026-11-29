import type { StatementReminder } from "@repo/schemas";
import { api, json } from "@test/helpers/api";
import {
	addTestMember,
	createTestHousehold,
	signInUser,
	type TestUser,
} from "@test/helpers/households";
import { october, postStatement } from "@test/helpers/statements";
import { householdApi } from "@test/helpers/transactions";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import {
	ledgerAccounts,
	pushSubscriptions,
	statementAccounts,
} from "@/db/schema";
import { type Pusher, pusher } from "@/lib/push";
import { hashStatementNumber } from "@/routes/imports/statement-number";
import {
	isStatementDue,
	runStatementReminders,
} from "@/routes/imports/statement-reminders";

/** `hours` past midnight in Montreal (UTC-5 in winter) on `day`. */
const montreal = (day: string, hours = 1) =>
	new Date(new Date(`${day}T05:00:00Z`).getTime() + hours * 3_600_000);

describe("isStatementDue", () => {
	it("is due from the 5th, when nothing was imported since the 1st", () => {
		expect(isStatementDue("2026-12-04", "2026-11-03")).toBe(false);
		expect(isStatementDue("2026-12-05", "2026-11-03")).toBe(true);
		expect(isStatementDue("2026-12-28", "2026-11-30")).toBe(true);
		expect(isStatementDue("2026-12-05", "2026-12-01")).toBe(false);
	});

	it("catches up on the months missed", () => {
		expect(isStatementDue("2027-01-05", "2026-10-02")).toBe(true);
	});
});

/** Alice holds Everyday and Savings, Bob his own account and the shared one. */
async function setUp() {
	const alice = await signInUser("alice@example.com");
	const bob = await signInUser("bob@example.com");
	const household = await createTestHousehold(alice.cookie);
	await addTestMember(household.id, bob.id);
	const h = householdApi(household.id);
	const everyday = await h.account(alice, { name: "Everyday" });
	const savings = await h.account(alice, { name: "Savings" });
	const bobs = await h.account(bob, { name: "Bob's" });
	const joint = await h.account(alice, {
		name: "Joint",
		holderIds: [alice.id, bob.id],
	});
	const never = await h.account(alice, { name: "Never imported" });

	/** A statement of the account imported on that day. */
	const importedOn = (accountId: string, at: Date, number = accountId) =>
		db.insert(statementAccounts).values({
			householdId: household.id,
			accountId,
			numberHash: hashStatementNumber(number),
			bankName: "Caisse du Plateau",
			numberEnd: number.slice(-4),
			lastImportedAt: at,
		});
	const reminders = async (user: TestUser) =>
		json<StatementReminder>(
			await api(`${h.base}/imports/reminders`, { cookie: user.cookie }),
		);
	return {
		alice,
		bob,
		household,
		h,
		everyday,
		savings,
		bobs,
		joint,
		never,
		importedOn,
		reminders,
	};
}

describe("GET …/imports/reminders", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("lists the member's accounts still to import this month, from the 5th", async () => {
		const { alice, bob, everyday, savings, joint, importedOn, reminders } =
			await setUp();
		await importedOn(everyday.id, montreal("2026-11-03"));
		await importedOn(savings.id, montreal("2026-12-02"));
		await importedOn(joint.id, montreal("2026-10-28"));

		vi.setSystemTime(montreal("2026-12-04", 23));
		expect(await reminders(alice)).toEqual({ accounts: [] });

		vi.setSystemTime(montreal("2026-12-05"));
		expect(await reminders(alice)).toEqual({
			accounts: [
				{ id: everyday.id, name: "Everyday", lastImportedOn: "2026-11-03" },
				{ id: joint.id, name: "Joint", lastImportedOn: "2026-10-28" },
			],
		});
		// Bob holds the joint account only
		expect(await reminders(bob)).toMatchObject({
			accounts: [{ id: joint.id }],
		});
	});

	it("takes the last import of an account's statements, and leaves archived accounts out", async () => {
		const { alice, everyday, savings, importedOn, reminders } = await setUp();
		// A card renewed under another number
		await importedOn(everyday.id, montreal("2026-10-03"), "old-number");
		await importedOn(everyday.id, montreal("2026-12-03"), "new-number");
		await importedOn(savings.id, montreal("2026-10-03"));
		await db
			.update(ledgerAccounts)
			.set({ archivedAt: new Date() })
			.where(eq(ledgerAccounts.id, savings.id));

		vi.setSystemTime(montreal("2026-12-05"));

		expect(await reminders(alice)).toEqual({ accounts: [] });
	});

	it("hides the household from outsiders and requires a session", async () => {
		const { h } = await setUp();
		const carol = await signInUser("carol@example.com");

		expect(
			(await api(`${h.base}/imports/reminders`, { cookie: carol.cookie }))
				.status,
		).toBe(404);
		expect((await api(`${h.base}/imports/reminders`)).status).toBe(401);
	});
});

describe("an import", () => {
	it("moves the account's last import, even with nothing new in it", async () => {
		const { alice, h, everyday } = await setUp();

		const response = await postStatement(`${h.base}/imports`, alice, october, {
			plan: {
				accounts: [{ index: 0, target: { accountId: everyday.id }, lines: [] }],
			},
		});

		expect(response.status).toBe(201);
		const [known] = await db
			.select({ lastImportedAt: statementAccounts.lastImportedAt })
			.from(statementAccounts)
			.where(eq(statementAccounts.accountId, everyday.id));
		expect(known?.lastImportedAt.getTime()).toBeGreaterThan(
			Date.now() - 60_000,
		);
	});
});

describe("runStatementReminders", () => {
	let send: ReturnType<typeof vi.fn<Pusher["send"]>>;

	beforeEach(() => {
		pusher.publicKey = "public";
		send = vi.fn<Pusher["send"]>().mockResolvedValue("sent");
		vi.spyOn(pusher, "send").mockImplementation(send);
	});

	afterEach(() => {
		pusher.publicKey = null;
		vi.restoreAllMocks();
	});

	it("tells each holder their accounts still to import, once a month", async () => {
		const { alice, bob, everyday, joint, importedOn } = await setUp();
		await db.insert(pushSubscriptions).values(
			[alice, bob].map((user, index) => ({
				userId: user.id,
				endpoint: `https://push.example.com/${index}`,
				p256dh: "p256dh",
				auth: "auth",
				locale: index === 0 ? ("fr" as const) : ("en" as const),
			})),
		);
		await importedOn(everyday.id, montreal("2026-11-03"));
		await importedOn(joint.id, montreal("2026-11-04"));

		expect(await runStatementReminders(montreal("2026-12-04"))).toBe(0);
		expect(await runStatementReminders(montreal("2026-12-05"))).toBe(2);
		expect(await runStatementReminders(montreal("2026-12-20"))).toBe(0);

		expect(send).toHaveBeenCalledTimes(2);
		expect(send).toHaveBeenCalledWith(
			expect.objectContaining({ endpoint: "https://push.example.com/0" }),
			expect.objectContaining({
				body: "Les relevés du mois dernier sont encore à importer : Everyday et Joint.",
				url: "/import",
			}),
		);
		expect(send).toHaveBeenCalledWith(
			expect.objectContaining({ endpoint: "https://push.example.com/1" }),
			expect.objectContaining({
				body: "Last month's statements are still to import: Joint.",
			}),
		);

		// The next month, again
		expect(await runStatementReminders(montreal("2027-01-05"))).toBe(2);
	});

	it("tells a member only once when two runs meet", async () => {
		const { everyday, importedOn } = await setUp();
		await importedOn(everyday.id, montreal("2026-11-03"));

		const runs = await Promise.all([
			runStatementReminders(montreal("2026-12-05")),
			runStatementReminders(montreal("2026-12-05")),
		]);

		expect(runs[0] + runs[1]).toBe(1);
	});
});
