CREATE TABLE `voice_calls` (
	`id` text PRIMARY KEY NOT NULL,
	`scenario` text NOT NULL,
	`policy_version` text NOT NULL,
	`reactor_prompt` text NOT NULL,
	`case_file` text,
	`status` text NOT NULL,
	`revision` integer NOT NULL,
	`last_reply` text NOT NULL,
	`review_decision` text,
	`review_note` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `voice_calls_updated` ON `voice_calls` (`updated_at`);--> statement-breakpoint
CREATE TABLE `voice_events` (
	`call_id` text NOT NULL,
	`event_id` text NOT NULL,
	`revision` integer NOT NULL,
	`request_key` text NOT NULL,
	`actor` text NOT NULL,
	`kind` text NOT NULL,
	`text` text NOT NULL,
	`details` text NOT NULL,
	`command` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`call_id`, `event_id`),
	FOREIGN KEY (`call_id`) REFERENCES `voice_calls`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `voice_events_revision` ON `voice_events` (`call_id`,`revision`);--> statement-breakpoint
CREATE TABLE `voice_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`scenario` text NOT NULL,
	`reactor_prompt` text NOT NULL
);
