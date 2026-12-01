CREATE TABLE `agent_runs` (
	`agent` text PRIMARY KEY NOT NULL,
	`last_run` text,
	`next_run` text,
	`running` integer DEFAULT false NOT NULL,
	`last_message` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `approvals` (
	`id` text PRIMARY KEY NOT NULL,
	`agent` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`payload` text DEFAULT '{}' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`dedupe_key` text,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`decided_at` text,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`category` text,
	`description` text DEFAULT '' NOT NULL,
	`supplier` text DEFAULT '' NOT NULL,
	`amount` real NOT NULL,
	`product_id` text,
	`reviewed` integer DEFAULT false NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `factory_order_items` (
	`id` text PRIMARY KEY NOT NULL,
	`factory_order_id` text NOT NULL,
	`product_id` text NOT NULL,
	`qty` integer NOT NULL,
	`unit_cost` real
);
--> statement-breakpoint
CREATE TABLE `factory_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`supplier` text DEFAULT '' NOT NULL,
	`ordered_on` text,
	`eta` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`freight_cost` real DEFAULT 0 NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`created_by` text DEFAULT 'me' NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` text PRIMARY KEY NOT NULL,
	`order_id` text NOT NULL,
	`product_id` text NOT NULL,
	`qty` integer NOT NULL,
	`unit_price` real NOT NULL
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`number` text NOT NULL,
	`date` text NOT NULL,
	`channel` text NOT NULL,
	`customer` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'paid' NOT NULL,
	`shipping_cost` real DEFAULT 0 NOT NULL,
	`partner_id` text,
	`notes` text DEFAULT '' NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `partner_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`partner_id` text NOT NULL,
	`date` text NOT NULL,
	`kind` text DEFAULT 'note' NOT NULL,
	`text` text NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `partners` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`type` text DEFAULT 'Retailer' NOT NULL,
	`stage` text DEFAULT 'Lead' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`contact_name` text DEFAULT '' NOT NULL,
	`email` text DEFAULT '' NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`next_follow_up` text,
	`next_action` text DEFAULT '' NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `post_metrics` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`date` text NOT NULL,
	`views` integer DEFAULT 0 NOT NULL,
	`likes` integer DEFAULT 0 NOT NULL,
	`comments` integer DEFAULT 0 NOT NULL,
	`saves` integer DEFAULT 0 NOT NULL,
	`shares` integer DEFAULT 0 NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `posts` (
	`id` text PRIMARY KEY NOT NULL,
	`platform` text DEFAULT 'Instagram' NOT NULL,
	`date` text,
	`title` text NOT NULL,
	`caption` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'idea' NOT NULL,
	`product_id` text,
	`created_by` text DEFAULT 'me' NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`sku` text NOT NULL,
	`model` text NOT NULL,
	`color` text DEFAULT '' NOT NULL,
	`category` text DEFAULT 'glasses' NOT NULL,
	`ean` text DEFAULT '' NOT NULL,
	`unit_cost` real,
	`price` real,
	`wholesale_price` real,
	`low_stock_threshold` integer,
	`active` integer DEFAULT true NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_sku_unique` ON `products` (`sku`);--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`date` text NOT NULL,
	`qty` integer NOT NULL,
	`kind` text DEFAULT 'purchase' NOT NULL,
	`unit_cost` real,
	`note` text DEFAULT '' NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL
);
