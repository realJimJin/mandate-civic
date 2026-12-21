ALTER TABLE authors ADD COLUMN auth_uid TEXT;
--> statement-breakpoint
ALTER TABLE authors ADD COLUMN recovery_email TEXT COLLATE NOCASE;
--> statement-breakpoint
CREATE UNIQUE INDEX author_identity ON authors(auth_uid) WHERE auth_uid IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX recovery_address ON authors(recovery_email) WHERE recovery_email IS NOT NULL;
