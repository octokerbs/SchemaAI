import { Resend } from "resend";

export const resend = new Resend(process.env.RESEND_API_KEY || "re_placeholder");

export async function sendAuthCode(email: string, code: string) {
  const from = process.env.RESEND_FROM_EMAIL || "SchemaAI <onboarding@resend.dev>";

  await resend.emails.send({
    from,
    to: email,
    subject: "Your SchemaAI login code",
    html: `
      <div style="font-family: sans-serif; max-width: 400px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #111; margin-bottom: 8px;">SchemaAI</h2>
        <p style="color: #555; margin-bottom: 24px;">Your login code is:</p>
        <div style="background: #f4f4f5; border-radius: 8px; padding: 16px; text-align: center; margin-bottom: 24px;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #111;">${code}</span>
        </div>
        <p style="color: #888; font-size: 14px;">This code expires in 10 minutes.</p>
      </div>
    `,
  });
}
