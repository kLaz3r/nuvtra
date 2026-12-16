CREATE TABLE "nuvtra_rate_limit" (
	"key" varchar(512) PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"window_start" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
