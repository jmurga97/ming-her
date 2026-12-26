CREATE TABLE `voice_event_counts` (
	`kind` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL
);
--> statement-breakpoint
-- Trigger first, then absolute counts: an event stored between the two statements is neither lost nor counted twice.
CREATE TRIGGER `voice_events_count` AFTER INSERT ON `voice_events` BEGIN
	INSERT INTO `voice_event_counts` (`kind`, `count`) VALUES (NEW.`kind`, 1) ON CONFLICT (`kind`) DO UPDATE SET `count` = `count` + 1;
END;
--> statement-breakpoint
INSERT INTO `voice_event_counts` (`kind`, `count`) SELECT `kind`, COUNT(*) FROM `voice_events` WHERE true GROUP BY `kind` ON CONFLICT (`kind`) DO UPDATE SET `count` = excluded.`count`;
