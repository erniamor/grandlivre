import { describe, expect, it } from "vitest";
import { takeSharedStatement } from "@/features/imports/shared-statement";

/** The browser's caches, as far as the shared statement goes. */
function fakeCaches(kept?: Response) {
	const entries = new Map<string, Response>(
		kept ? [["/import/shared-file", kept]] : [],
	);
	const storage = {
		open: async (name: string) => {
			expect(name).toBe("grandlivre-shared");
			return {
				match: async (key: string) => entries.get(key)?.clone(),
				delete: async (key: string) => entries.delete(key),
			};
		},
	} as unknown as CacheStorage;
	return { storage, entries };
}

describe("takeSharedStatement", () => {
	it("gives the file shared, with its name, then forgets it", async () => {
		const { storage, entries } = fakeCaches(
			new Response("a,b\n1,2", {
				headers: {
					"Content-Type": "text/csv",
					"X-File-Name": encodeURIComponent("relevé novembre.csv"),
				},
			}),
		);

		const file = await takeSharedStatement(storage);

		expect(file?.name).toBe("relevé novembre.csv");
		expect(file?.type).toBe("text/csv");
		expect(await file?.text()).toBe("a,b\n1,2");
		expect(entries.size).toBe(0);
		expect(await takeSharedStatement(storage)).toBeNull();
	});

	it("is null without a file kept, or without caches", async () => {
		expect(await takeSharedStatement(fakeCaches().storage)).toBeNull();
		expect(await takeSharedStatement(undefined)).toBeNull();
	});
});
