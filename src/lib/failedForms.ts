import { list, put } from "@vercel/blob";
import { within } from "./within";

/**
 * Form submissions whose email could not be sent, so no message is lost. Private Blob store
 * (wheretoyeg-ad-stats), one JSON file each: failed-forms/<form>/<time>-<random>.json
 * Normal submissions are never stored. /api/ad-stats reports how many are waiting, never what is in them.
 */
const PREFIX = "failed-forms/";
// The Blob library retries for minutes when the store is down.
const WAIT = 5000;

/** Never throws: the visitor gets the error message either way. */
export async function saveFailedForm(form: "contact" | "get-listed", data: object): Promise<void> {
  try {
    const at = new Date().toISOString();
    await within(WAIT, "Blob", put(`${PREFIX}${form}/${at.replace(/[:.]/g, "-")}.json`, JSON.stringify({ form, at, ...data }, null, 2), {
      access: "private", addRandomSuffix: true, contentType: "application/json", abortSignal: AbortSignal.timeout(WAIT),
    }));
    console.error(`${form}: email not sent, submission kept in ${PREFIX}${form}/`);
  } catch (err) {
    console.error(`${form}: email not sent and the submission could not be kept`, err);
  }
}

/** How many are waiting (up to 1000), or null when the store does not answer. */
export async function countFailedForms(): Promise<number | null> {
  try {
    return (await within(WAIT, "Blob", list({ prefix: PREFIX, limit: 1000, abortSignal: AbortSignal.timeout(WAIT) }))).blobs.length;
  } catch (err) {
    console.error("failed-forms count failed", err);
    return null;
  }
}
