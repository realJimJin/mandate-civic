create schema mandate;
create table mandate.official(id text primary key, name text not null, jurisdiction text not null);
create table mandate.source(id bigint generated always as identity primary key,url text not null check(url like 'https://%'), published date, retrieved timestamptz not null, kind text not null, permitted_document text, unique(url,retrieved));
create table mandate.claim(key text, revision int check(revision>0), official text references mandate.official, issue text not null, jurisdiction text not null, value jsonb not null, source bigint not null references mandate.source, excerpt text, status text check(status in ('pending','verified','conflict','incomplete','stale')) not null, correction_reason text,primary key(key,revision));
create table mandate.commitment(key text, revision int, status text check(status in ('implemented','partially implemented','pending','withdrawn','no documented action','insufficient evidence')),primary key(key,revision),foreign key(key,revision) references mandate.claim);
create table mandate.translation(key text, revision int, locale text, body text not null, ai_generated boolean not null, primary key(key,revision,locale), foreign key(key,revision) references mandate.claim);
revoke all on schema mandate from public;
