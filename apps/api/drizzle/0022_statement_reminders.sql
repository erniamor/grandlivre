CREATE TABLE "notification_log" (
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"period" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_log_user_id_kind_period_pk" PRIMARY KEY("user_id","kind","period")
);
--> statement-breakpoint
ALTER TABLE "statement_accounts" ADD COLUMN "last_imported_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_log" ADD CONSTRAINT "notification_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Added by hand to the generated migration: the accounts already imported take
-- the day of their last import, from their lines, else the day they were first
-- imported, rather than the day of this migration
UPDATE "statement_accounts" SET "last_imported_at" = COALESCE(
	(
		SELECT max("statement_imports"."created_at")
		FROM "statement_lines"
		INNER JOIN "statement_imports" ON "statement_imports"."id" = "statement_lines"."import_id"
		WHERE "statement_lines"."account_id" = "statement_accounts"."account_id"
	),
	"statement_accounts"."created_at"
);
