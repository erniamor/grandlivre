// Grand Livre's service worker. It makes the app installable, keeps the build's
// files (hashed names, never changed) for faster loads, shows the offline
// page when a page can't load, and shows the notifications the API sends. Pages and data (the API) are never cached:
// what's shown is always up to date.
const ASSETS_CACHE = "grandlivre-assets";
// Filled by the page itself (src/features/pwa/service-worker.ts)
const OFFLINE_CACHE = "grandlivre-offline";
const OFFLINE_PATH = "/offline";
// A statement shared to the installed app (see the manifest's share_target),
// kept until the import page takes it. Keep in sync with
// src/features/pwa/manifest.ts and src/features/imports/shared-statement.ts
const SHARE_TARGET_PATH = "/import/share";
const SHARE_TARGET_FIELD = "statement";
const SHARED_CACHE = "grandlivre-shared";
const SHARED_FILE = "/import/shared-file";
const MAX_ASSETS = 200;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
	event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) {
		return;
	}
	if (request.method === "POST" && url.pathname === SHARE_TARGET_PATH) {
		event.respondWith(receiveShared(request));
		return;
	}
	if (request.method !== "GET") {
		return;
	}
	if (request.mode === "navigate") {
		event.respondWith(fetch(request).catch(() => offline(url)));
	} else if (url.pathname.startsWith("/assets/")) {
		event.respondWith(cacheFirst(request));
	}
});

/**
 * Sends the browser to the offline page, which remembers the page asked for:
 * served at its own address, it starts as itself once interactive.
 */
async function offline(url) {
	const page = await caches.match(OFFLINE_PATH, { cacheName: OFFLINE_CACHE });
	if (!page) {
		return Response.error();
	}
	if (url.pathname === OFFLINE_PATH) {
		return page;
	}
	const from = encodeURIComponent(url.pathname + url.search);
	return Response.redirect(`${OFFLINE_PATH}?from=${from}`, 302);
}

async function cacheFirst(request) {
	const cache = await caches.open(ASSETS_CACHE);
	const cached = await cache.match(request);
	if (cached) {
		return cached;
	}
	const response = await fetch(request);
	if (response.ok) {
		await cache.put(request, response.clone());
		await trim(cache);
	}
	return response;
}

/**
 * Keeps the file shared to the app, its name with it, then opens the import
 * page, which takes it. Nothing leaves the device: the file is read there,
 * as one chosen by hand.
 */
async function receiveShared(request) {
	const shared = await caches.open(SHARED_CACHE);
	await shared.delete(SHARED_FILE);
	try {
		const form = await request.formData();
		const file = form.get(SHARE_TARGET_FIELD);
		if (file instanceof File) {
			await shared.put(
				SHARED_FILE,
				new Response(file, {
					headers: {
						"Content-Type": file.type || "text/csv",
						"X-File-Name": encodeURIComponent(file.name),
					},
				}),
			);
		}
	} catch {
		// The import page says the file couldn't be received
	}
	return Response.redirect("/import?shared=1", 303);
}

/** Drops the oldest files, left by previous builds. */
async function trim(cache) {
	const keys = await cache.keys();
	for (const key of keys.slice(0, Math.max(0, keys.length - MAX_ASSETS))) {
		await cache.delete(key);
	}
}

// A notification sent by the API (see apps/api/src/lib/push.ts): its title,
// text, the page it opens and its tag, a newer one replacing the older
self.addEventListener("push", (event) => {
	const message = readMessage(event);
	if (!message) {
		return;
	}
	event.waitUntil(
		self.registration.showNotification(message.title, {
			body: message.body,
			tag: message.tag,
			icon: "/icon-192.png",
			data: { url: message.url },
		}),
	);
});

function readMessage(event) {
	try {
		const message = event.data?.json();
		return typeof message?.title === "string" ? message : null;
	} catch {
		return null;
	}
}

// Opens the notification's page in the app's window already open, or in a
// new one; only a page of the app
self.addEventListener("notificationclick", (event) => {
	event.notification.close();
	const path = event.notification.data?.url;
	const asked = new URL(
		typeof path === "string" ? path : "/",
		self.location.origin,
	);
	const url =
		asked.origin === self.location.origin
			? asked
			: new URL("/", self.location.origin);
	event.waitUntil(openPage(url));
});

async function openPage(url) {
	const windows = await self.clients.matchAll({
		type: "window",
		includeUncontrolled: true,
	});
	const open = windows.find(
		(client) => new URL(client.url).origin === self.location.origin,
	);
	if (open) {
		await open.focus();
		return open.navigate(url.href);
	}
	return self.clients.openWindow(url.href);
}
