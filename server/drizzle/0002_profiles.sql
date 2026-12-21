ALTER TABLE authors ADD COLUMN profile_active INTEGER NOT NULL DEFAULT 0 CHECK(profile_active IN (0,1));
--> statement-breakpoint
CREATE TABLE follows (
 id INTEGER PRIMARY KEY,
 reader_id INTEGER NOT NULL REFERENCES authors(id) ON DELETE CASCADE,
 author_id INTEGER REFERENCES authors(id) ON DELETE CASCADE,
 CHECK (reader_id <> author_id),
 UNIQUE(reader_id,author_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX one_featured_follow ON follows(reader_id) WHERE author_id IS NULL;
--> statement-breakpoint
CREATE INDEX profile_followers ON follows(author_id,reader_id);
--> statement-breakpoint
CREATE INDEX published_by_author ON publications(author_id,state,id);
