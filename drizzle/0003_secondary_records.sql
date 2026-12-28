CREATE TABLE `secondary_records` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`value` real,
	`details` text DEFAULT '{}' NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `secondary_records_date_kind` ON `secondary_records` (`date`,`kind`);