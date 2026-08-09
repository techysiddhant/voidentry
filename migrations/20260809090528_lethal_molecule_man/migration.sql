CREATE TABLE `settlement` (
	`id` text PRIMARY KEY,
	`participant_id` text NOT NULL,
	`amount` integer NOT NULL,
	`method` text,
	`date` text NOT NULL,
	`note` text,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_settlement_participant_id_expense_split_participant_id_fk` FOREIGN KEY (`participant_id`) REFERENCES `expense_split_participant`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `settlement_participant_idx` ON `settlement` (`participant_id`);