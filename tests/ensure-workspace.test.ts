import { expect, test } from "vitest";
import { testDb } from "./db";

const ALICE = "00000000-0000-0000-0000-0000000000a1";
const BOB = "00000000-0000-0000-0000-0000000000b0";

test("ensure_workspace creates one workspace per user, then returns it", async () => {
  const db = await testDb();
  await db.exec(`insert into auth.users (id) values ('${ALICE}'), ('${BOB}')`);
  const as = (uid: string | null) => db.exec(`select set_config('request.jwt.claim.sub', '${uid ?? ""}', false)`);
  const ensure = async (name: string) =>
    (await db.query<{ id: string }>("select ensure_workspace($1) as id", [name])).rows[0].id;

  await as(null);
  await expect(ensure("x")).rejects.toThrow(/not authenticated/);

  await as(ALICE);
  const first = await ensure("Acme");
  expect(await ensure("Something else")).toBe(first); // idempotent: no second workspace

  await as(BOB);
  const bobs = await ensure("   "); // blank name falls back
  expect(bobs).not.toBe(first);

  const rows = await db.query<{ name: string; user_id: string; role: string }>(
    "select w.name, m.user_id, m.role from workspaces w join members m on m.workspace_id = w.id order by w.name",
  );
  expect(rows.rows).toEqual([
    { name: "Acme", user_id: ALICE, role: "admin" },
    { name: "My workspace", user_id: BOB, role: "admin" },
  ]);
});
