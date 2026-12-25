// Replaces src/lib/failedForms.ts inside the Worker: the copies go to D1 (table failed_forms) instead of Vercel Blob.
import { within } from "../../src/lib/within";

interface Statement { bind(...values: unknown[]): Statement; all<T>(): Promise<{ results: T[] }> }
export type Db = { prepare(sql: string): Statement; batch(list: Statement[]): Promise<unknown> };
const WAIT = 5000;
let db: Db | undefined;
export const useDb = (d: Db) => { db = d; };

/** Never throws: the visitor gets the error message either way. */
export async function saveFailedForm(form: "contact" | "get-listed", data: object): Promise<void> {
  try {
    if (!db) throw new Error("no database");
    const row = db.prepare("INSERT INTO failed_forms (at, form, data) VALUES (?, ?, ?)");
    await within(WAIT, "D1", db.batch([row.bind(new Date().toISOString(), form, JSON.stringify(data))]));
    console.error(`${form}: email not sent, submission kept in failed_forms`);
  } catch (err) {
    console.error(`${form}: email not sent and the submission could not be kept`, err);
  }
}

/** How many are waiting, or null when the database does not answer. */
export async function countFailedForms(): Promise<number | null> {
  try {
    if (!db) throw new Error("no database");
    const { results } = await within(WAIT, "D1", db.prepare("SELECT COUNT(*) AS n FROM failed_forms").bind().all<{ n: number }>());
    return results[0]?.n ?? 0;
  } catch (err) {
    console.error("failed_forms count failed", err);
    return null;
  }
}
