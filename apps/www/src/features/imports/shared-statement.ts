// Where the service worker keeps a statement shared to the installed app.
// Keep in sync with public/sw.js
const SHARED_CACHE = "grandlivre-shared";
const SHARED_FILE = "/import/shared-file";

/**
 * Takes the statement shared to the app, once: the file as it was shared,
 * with its name, then forgotten. Null when there is none, or the browser
 * keeps no cache.
 */
export async function takeSharedStatement(
	storage: CacheStorage | undefined = globalThis.caches,
): Promise<File | null> {
	if (!storage) {
		return null;
	}
	try {
		const cache = await storage.open(SHARED_CACHE);
		const response = await cache.match(SHARED_FILE);
		if (!response) {
			return null;
		}
		await cache.delete(SHARED_FILE);
		const name = decodeURIComponent(
			response.headers.get("X-File-Name") ?? "statement.csv",
		);
		return new File([await response.blob()], name, {
			type: response.headers.get("Content-Type") ?? "text/csv",
		});
	} catch {
		return null;
	}
}
