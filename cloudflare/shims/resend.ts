// Stands in for the "resend" package inside the Worker.
// FORMS_MODE "test" is a dry run: nothing leaves the Worker. "live" sends through Resend. Anything else
// fails, so a lost setting shows an error instead of a false "message sent".
type Email = { from: string; to: string; replyTo?: string; subject: string; html: string; text: string };

export class Resend {
  constructor(private key: string) {}
  emails = {
    send: async ({ replyTo, ...mail }: Email) => {
      if (process.env.FORMS_MODE === "test") return { data: { id: "dry-run" }, error: null };
      if (process.env.FORMS_MODE !== "live") throw new Error("FORMS_MODE is not set");
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ...mail, reply_to: replyTo }),
      });
      // Throw, so the visitor sees "please try again" instead of a false success.
      if (!res.ok) throw new Error(`Resend answered ${res.status}`);
      return { data: await res.json(), error: null };
    },
  };
}
