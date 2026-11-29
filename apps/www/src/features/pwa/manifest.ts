import { defaultTheme, themeBarColors } from "@repo/themes";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Where the installed app opens. */
export const START_URL = "/dashboard";

/**
 * Where a statement shared to the installed app is sent: the service worker
 * takes it there (public/sw.js), keeps the file and opens the import with it.
 * Keep in sync with public/sw.js.
 */
export const SHARE_TARGET_PATH = "/import/share";

/** The form field the shared file comes in. Keep in sync with public/sw.js. */
export const SHARE_TARGET_FIELD = "statement";

/** The web app manifest, in the given language: what installing the app shows. */
export function webManifest(locale: Locale) {
	const color = themeBarColors[defaultTheme].light;
	return {
		id: "/",
		name: m.app_name({}, { locale }),
		short_name: m.app_name({}, { locale }),
		description: m.pwa_description({}, { locale }),
		lang: locale,
		start_url: START_URL,
		scope: "/",
		display: "standalone",
		// The header's band: the splash screen and the window match it
		background_color: color,
		theme_color: color,
		icons: [
			{ src: "/icon-192.png", sizes: "192x192", type: "image/png" },
			{ src: "/icon-512.png", sizes: "512x512", type: "image/png" },
			{
				src: "/icon-maskable-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
		],
		shortcuts: [{ name: m.dashboard_title({}, { locale }), url: "/dashboard" }],
		// A bank's CSV shared from the phone (Android; iOS has no share target),
		// under the names phones give it
		share_target: {
			action: SHARE_TARGET_PATH,
			method: "POST",
			enctype: "multipart/form-data",
			params: {
				files: [
					{
						name: SHARE_TARGET_FIELD,
						accept: [
							"text/csv",
							"text/comma-separated-values",
							"application/csv",
							".csv",
						],
					},
				],
			},
		},
	};
}
