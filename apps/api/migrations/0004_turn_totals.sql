CREATE TABLE `action_totals` (
	`action` text PRIMARY KEY NOT NULL,
	`turns` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `conversation_totals` (
	`id` text PRIMARY KEY NOT NULL,
	`turns` integer NOT NULL,
	`last_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `conversation_totals_last` ON `conversation_totals` (`last_at`);
--> statement-breakpoint
-- Triggers first, then absolute totals: a turn stored between two statements is neither lost nor counted twice.
CREATE TRIGGER `turns_totals_insert` AFTER INSERT ON `turns` BEGIN
	INSERT INTO `conversation_totals` (`id`, `turns`, `last_at`) VALUES (iif(NEW.`conversation_id` LIKE 'scenarios-%-%', substr(NEW.`conversation_id`, 1, 9 + instr(substr(NEW.`conversation_id`, 11), '-')), NEW.`conversation_id`), 1, NEW.`created_at`) ON CONFLICT (`id`) DO UPDATE SET `turns` = `turns` + 1, `last_at` = max(`last_at`, excluded.`last_at`);
	INSERT INTO `action_totals` (`action`, `turns`) VALUES (coalesce(NEW.`action`, ''), 1) ON CONFLICT (`action`) DO UPDATE SET `turns` = `turns` + 1;
END;
--> statement-breakpoint
CREATE TRIGGER `turns_totals_action` AFTER UPDATE OF `action` ON `turns` WHEN NEW.`action` IS NOT OLD.`action` BEGIN
	UPDATE `action_totals` SET `turns` = `turns` - 1 WHERE `action` = coalesce(OLD.`action`, '');
	INSERT INTO `action_totals` (`action`, `turns`) VALUES (coalesce(NEW.`action`, ''), 1) ON CONFLICT (`action`) DO UPDATE SET `turns` = `turns` + 1;
END;
--> statement-breakpoint
CREATE TRIGGER `turns_totals_created_at` AFTER UPDATE OF `created_at` ON `turns` WHEN NEW.`created_at` <> OLD.`created_at` BEGIN
	UPDATE `conversation_totals` SET `last_at` = (SELECT max(`created_at`) FROM `turns` WHERE `conversation_id` >= `conversation_totals`.`id` AND `conversation_id` < `conversation_totals`.`id` || '.' AND iif(`conversation_id` LIKE 'scenarios-%-%', substr(`conversation_id`, 1, 9 + instr(substr(`conversation_id`, 11), '-')), `conversation_id`) = `conversation_totals`.`id`) WHERE `id` = iif(NEW.`conversation_id` LIKE 'scenarios-%-%', substr(NEW.`conversation_id`, 1, 9 + instr(substr(NEW.`conversation_id`, 11), '-')), NEW.`conversation_id`);
END;
--> statement-breakpoint
INSERT INTO `conversation_totals` (`id`, `turns`, `last_at`) SELECT iif(`conversation_id` LIKE 'scenarios-%-%', substr(`conversation_id`, 1, 9 + instr(substr(`conversation_id`, 11), '-')), `conversation_id`), COUNT(*), max(`created_at`) FROM `turns` WHERE true GROUP BY 1 ON CONFLICT (`id`) DO UPDATE SET `turns` = excluded.`turns`, `last_at` = excluded.`last_at`;
--> statement-breakpoint
-- An action that lost its last turn since the triggers began has no turns to group, so its own row stands in with 0.
INSERT INTO `action_totals` (`action`, `turns`) SELECT `action`, sum(`n`) FROM (SELECT coalesce(`action`, '') AS `action`, 1 AS `n` FROM `turns` UNION ALL SELECT `action`, 0 FROM `action_totals`) WHERE true GROUP BY 1 ON CONFLICT (`action`) DO UPDATE SET `turns` = excluded.`turns`;
