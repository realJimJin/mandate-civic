export type Row = {
  id: number;
  username: string;
  edition: string;
  revision: number;
  created_at: string;
  updated_at: string;
};
export const view =
  "SELECT p.id,a.username,p.edition,p.created_at,p.updated_at,p.revision FROM publications p JOIN authors a ON a.id=p.author_id WHERE p.state='public' AND a.suspended=0";
export const visible = (r: Row) => ({
  id: r.id === -1 ? "chinatown" : "m-" + r.id,
  author: r.username,
  edition: JSON.parse(r.edition),
  revision: r.revision,
  created: r.created_at,
  updated: r.updated_at,
});
