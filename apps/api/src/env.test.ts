import { describe, expect, it } from "vitest";
import { parseEnv } from "@/env";

const validSource = {
	NODE_ENV: "production",
	PORT: "8080",
	API_URL: "https://api.grandlivre.example.com",
	APP_URL: "https://grandlivre.example.com",
	DATABASE_URL: "postgres://user:password@db.example.com:5432/grandlivre",
	BETTER_AUTH_SECRET: "a-production-secret-of-at-least-32-chars",
	CORS_ORIGINS:
		"https://grandlivre.example.com, https://www.grandlivre.example.com",
	RESEND_API_KEY: "re_production_key",
	EMAIL_FROM: "Grand Livre <hello@grandlivre.example.com>",
};

describe("parseEnv", () => {
	it("parses a valid environment", () => {
		expect(parseEnv(validSource)).toEqual({
			NODE_ENV: "production",
			PORT: 8080,
			API_URL: "https://api.grandlivre.example.com",
			APP_URL: "https://grandlivre.example.com",
			DATABASE_URL: "postgres://user:password@db.example.com:5432/grandlivre",
			BETTER_AUTH_SECRET: "a-production-secret-of-at-least-32-chars",
			CORS_ORIGINS: [
				"https://grandlivre.example.com",
				"https://www.grandlivre.example.com",
			],
			RESEND_API_KEY: "re_production_key",
			EMAIL_FROM: "Grand Livre <hello@grandlivre.example.com>",
			// Every 15 minutes
			RECURRING_RUN_EVERY_SECONDS: 900,
		});
	});

	it("applies defaults for NODE_ENV and PORT", () => {
		const { NODE_ENV, PORT, ...required } = validSource;
		expect(parseEnv(required)).toMatchObject({
			NODE_ENV: "development",
			PORT: 3001,
		});
	});

	it("runs the recurring transactions as often as asked, but not more than every 5 seconds", () => {
		expect(
			parseEnv({ ...validSource, RECURRING_RUN_EVERY_SECONDS: "10" })
				.RECURRING_RUN_EVERY_SECONDS,
		).toBe(10);
		expect(() =>
			parseEnv({ ...validSource, RECURRING_RUN_EVERY_SECONDS: "1" }),
		).toThrow();
	});

	it("rejects a missing DATABASE_URL", () => {
		const { DATABASE_URL, ...rest } = validSource;
		expect(() => parseEnv(rest)).toThrow(/DATABASE_URL/);
	});

	it("rejects a non-PostgreSQL DATABASE_URL", () => {
		expect(() =>
			parseEnv({
				...validSource,
				DATABASE_URL: "mysql://localhost/grandlivre",
			}),
		).toThrow(/DATABASE_URL/);
	});

	it("rejects a short BETTER_AUTH_SECRET", () => {
		expect(() =>
			parseEnv({ ...validSource, BETTER_AUTH_SECRET: "too-short" }),
		).toThrow(/at least 32 characters/);
	});

	it("accepts the VAPID keys set together, with a subject", () => {
		expect(
			parseEnv({
				...validSource,
				VAPID_PUBLIC_KEY: "public",
				VAPID_PRIVATE_KEY: "private",
			}),
		).toMatchObject({
			VAPID_PUBLIC_KEY: "public",
			VAPID_PRIVATE_KEY: "private",
		});
		expect(() =>
			parseEnv({ ...validSource, VAPID_PUBLIC_KEY: "public" }),
		).toThrow(/VAPID_PRIVATE_KEY/);
	});

	it("requires a VAPID subject when APP_URL isn't https", () => {
		const keys = { VAPID_PUBLIC_KEY: "public", VAPID_PRIVATE_KEY: "private" };
		const local = { ...validSource, ...keys, APP_URL: "http://localhost:3000" };

		expect(() => parseEnv(local)).toThrow(/VAPID_SUBJECT/);
		expect(
			parseEnv({ ...local, VAPID_SUBJECT: "mailto:admin@example.com" }),
		).toMatchObject({ VAPID_SUBJECT: "mailto:admin@example.com" });
		expect(() =>
			parseEnv({ ...local, VAPID_SUBJECT: "http://localhost" }),
		).toThrow(/VAPID_SUBJECT/);
	});

	it("accepts Google credentials set together", () => {
		expect(
			parseEnv({
				...validSource,
				GOOGLE_CLIENT_ID: "client-id",
				GOOGLE_CLIENT_SECRET: "client-secret",
			}),
		).toMatchObject({
			GOOGLE_CLIENT_ID: "client-id",
			GOOGLE_CLIENT_SECRET: "client-secret",
		});
	});

	it("rejects a Google client ID without its secret", () => {
		expect(() =>
			parseEnv({ ...validSource, GOOGLE_CLIENT_ID: "client-id" }),
		).toThrow(/must be set together/);
	});

	it("requires Resend in production", () => {
		const { RESEND_API_KEY, EMAIL_FROM, ...rest } = validSource;
		expect(() => parseEnv(rest)).toThrow(/required in production/);
	});

	it("doesn't require Resend outside production", () => {
		const { RESEND_API_KEY, EMAIL_FROM, ...rest } = validSource;
		expect(parseEnv({ ...rest, NODE_ENV: "development" })).not.toHaveProperty(
			"RESEND_API_KEY",
		);
	});

	it("rejects a Resend key without its sender", () => {
		const { EMAIL_FROM, ...rest } = validSource;
		expect(() => parseEnv({ ...rest, NODE_ENV: "development" })).toThrow(
			/must be set together/,
		);
	});

	it.each([
		"hello@grandlivre.example.com",
		"Grand Livre <hello@grandlivre.example.com>",
	])("accepts the sender %s", (from) => {
		expect(parseEnv({ ...validSource, EMAIL_FROM: from })).toMatchObject({
			EMAIL_FROM: from,
		});
	});

	it.each([
		"Grand Livre",
		"Grand Livre <hello>",
		"<hello@grandlivre.example.com",
	])("rejects the sender %s", (from) => {
		expect(() => parseEnv({ ...validSource, EMAIL_FROM: from })).toThrow(
			/EMAIL_FROM/,
		);
	});

	it("accepts a cookie domain shared by the API and the front end", () => {
		expect(
			parseEnv({ ...validSource, COOKIE_DOMAIN: "grandlivre.example.com" }),
		).toMatchObject({ COOKIE_DOMAIN: "grandlivre.example.com" });
	});

	it("rejects a cookie domain the API or the front end isn't served under", () => {
		expect(() =>
			parseEnv({ ...validSource, COOKIE_DOMAIN: "other.example.com" }),
		).toThrow(/served under COOKIE_DOMAIN/);
		expect(() =>
			parseEnv({ ...validSource, COOKIE_DOMAIN: "https://example.com" }),
		).toThrow(/COOKIE_DOMAIN/);
	});

	it("rejects an invalid CORS origin", () => {
		expect(() =>
			parseEnv({ ...validSource, CORS_ORIGINS: "not-a-url" }),
		).toThrow(/CORS_ORIGINS/);
	});
});
