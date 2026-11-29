// Grand Livre's service worker. It makes the app installable, keeps the build's
// files (hashed names, never changed) for faster loads, shows the offline
// page when a page can't load, and shows the notifications the API sends. Pages and data (the API) are never cached:
// what's shown is always up to date.
const ASSETS_CACHE = "grandlivre-assets";
// Filled by the page itself (src/features/pwa/service-worker.ts)
const OFFLINE_CACHE = "grandlivre-offline";
const OFFLINE_PATH = "/offline";
const MAX_ASSETS = 200;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
	event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== "GET" || url.origin !== self.location.origin) {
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
