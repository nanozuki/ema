ALTER TABLE `voter` ADD `exodus_user_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `voter_exodus_user_id_unique` ON `voter` (`exodus_user_id`);