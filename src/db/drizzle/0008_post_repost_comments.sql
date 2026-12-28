ALTER TABLE "post_reposts" ADD COLUMN IF NOT EXISTS "comment" varchar(4000) DEFAULT '' NOT NULL;
