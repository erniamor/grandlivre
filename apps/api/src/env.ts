import { z } from "zod";

function isWithinDomain(hostname: string, domain: string): boolean {
	return hostname === domain || hostname.endsWith(`.${domain}`);
}

const envSchema = z
	.object({
		NODE_ENV: z
			.enum(["development", "test", "production"])
			.default("development"),
		PORT: z.coerce.number().int().min(1).max(65535).default(3001),
		// Public URL of this API, used to build sign-in links and OAuth callbacks
		API_URL: z.url(),
		// Public URL of the front end, used to build the links sent by email
		APP_URL: z.url(),
		DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
		BETTER_AUTH_SECRET: z
			.string()
			.min(32, "BETTER_AUTH_SECRET must be at least 32 characters long"),
		// Claude API: turns notes into draft transactions; without it, the
		// assistant answers that it is unavailable and members enter by hand
		ANTHROPIC_API_KEY: z.string().min(1).optional(),
		// Mistral's API key, for the notes dictated through the microphone: their
		// audio is transcribed by Voxtral. Without it, dictating answers that it
		// is unavailable and members type their notes
		MISTRAL_API_KEY: z.string().min(1).optional(),
		// How often the due recurring transactions are recorded or set aside
		// for a member; shorter in development, to try them
		RECURRING_RUN_EVERY_SECONDS: z.coerce
			.number()
			.int()
			.min(5)
			.default(15 * 60),
		// Web Push: the keys the notifications are signed with (VAPID), both or
		// none, generated once with `npx web-push generate-vapid-keys`. Without
		// them, members can't turn notifications on
		VAPID_PUBLIC_KEY: z.string().min(1).optional(),
		VAPID_PRIVATE_KEY: z.string().min(1).optional(),
		// Who push services contact about the notifications: a mailto: or an
		// https: address; APP_URL when unset (it must then be https:)
		VAPID_SUBJECT: z
			.string()
			.regex(
				/^(mailto:|https:\/\/)/,
				"VAPID_SUBJECT must be a mailto: or https: URL",
			)
			.optional(),
		// Resend: sends the emails; required in production, optional elsewhere
		// (without it, emails are printed to the console)
		RESEND_API_KEY: z.string().startsWith("re_").optional(),
		// Sender of the emails, as "Name <address>" or "address", on a domain verified in Resend
		EMAIL_FROM: z
			.string()
			.regex(
				/^(?:[^<>]+ <[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/,
				'EMAIL_FROM must be "Name <address>" or "address"',
			)
			.optional(),
		// Parent domain of the API and the front end in production (e.g. example.com
		// for app.example.com and api.example.com): shares the session cookie
		COOKIE_DOMAIN: z
			.string()
			.regex(
				/^[a-z0-9-]+(\.[a-z0-9-]+)+$/,
				"COOKIE_DOMAIN must be a domain name, e.g. example.com",
			)
			.optional(),
		GOOGLE_CLIENT_ID: z.string().min(1).optional(),
		GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
		// Comma-separated list in the environment, turned into an array of origins
		CORS_ORIGINS: z
			.string()
			.transform((value) =>
				value
					.split(",")
					.map((origin) => origin.trim())
					.filter(Boolean),
			)
			.pipe(z.array(z.url()).min(1)),
	})
	.refine(
		(env) =>
			(env.GOOGLE_CLIENT_ID === undefined) ===
			(env.GOOGLE_CLIENT_SECRET === undefined),
		{
			message: "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set together",
			path: ["GOOGLE_CLIENT_SECRET"],
		},
	)
	.refine(
		(env) =>
			(env.VAPID_PUBLIC_KEY === undefined) ===
			(env.VAPID_PRIVATE_KEY === undefined),
		{
			message: "VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be set together",
			path: ["VAPID_PRIVATE_KEY"],
		},
	)
	// Push services only accept a mailto: or https: subject
	.refine(
		(env) =>
			env.VAPID_PUBLIC_KEY === undefined ||
			env.VAPID_SUBJECT !== undefined ||
			env.APP_URL.startsWith("https://"),
		{
			message: "VAPID_SUBJECT is required when APP_URL is not https:",
			path: ["VAPID_SUBJECT"],
		},
	)
	.refine(
		(env) =>
			(env.RESEND_API_KEY === undefined) === (env.EMAIL_FROM === undefined),
		{
			message: "RESEND_API_KEY and EMAIL_FROM must be set together",
			path: ["EMAIL_FROM"],
		},
	)
	.refine(
		(env) =>
			env.COOKIE_DOMAIN === undefined ||
			[env.API_URL, env.APP_URL].every((url) =>
				isWithinDomain(new URL(url).hostname, env.COOKIE_DOMAIN ?? ""),
			),
		{
			message: "API_URL and APP_URL must be served under COOKIE_DOMAIN",
			path: ["COOKIE_DOMAIN"],
		},
	)
	// Without it, sign-in links and codes could only end up in the logs
	.refine((env) => env.NODE_ENV !== "production" || env.RESEND_API_KEY, {
		message: "RESEND_API_KEY and EMAIL_FROM are required in production",
		path: ["RESEND_API_KEY"],
	});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
	const result = envSchema.safeParse(source);
	if (!result.success) {
		throw new Error(
			`Invalid environment variables:\n${z.prettifyError(result.error)}`,
		);
	}
	return result.data;
}

export const env = parseEnv(process.env);
