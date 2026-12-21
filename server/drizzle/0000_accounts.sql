CREATE TABLE authors (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 username TEXT NOT NULL COLLATE NOCASE UNIQUE,
 key_hash TEXT NOT NULL,
 created_at TEXT NOT NULL,
 suspended INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE publications (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 author_id INTEGER NOT NULL REFERENCES authors(id),
 edition TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'public' CHECK (state IN ('public','withdrawn','hidden')),
 UNIQUE(author_id,edition)
);
--> statement-breakpoint
CREATE INDEX public_list ON publications(state,id);
--> statement-breakpoint
CREATE INDEX author_list ON publications(author_id,created_at);
--> statement-breakpoint
CREATE TABLE flags (
 study_id INTEGER NOT NULL REFERENCES publications(id),
 reporter INTEGER NOT NULL REFERENCES authors(id),
 reason TEXT NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(study_id,reporter)
);
--> statement-breakpoint
CREATE TABLE request_counts (
 bucket TEXT PRIMARY KEY,
 hits INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX expired_counts ON request_counts(expires);
