import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendAuthCode } from "@/lib/resend";

export async function POST(req: NextRequest) {
  const { email } = await req.json();

  if (!email || typeof email !== "string") {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Create user if they don't exist
  let user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    user = await prisma.user.create({
      data: { email: normalizedEmail },
    });
  }

  // Generate 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();

  // Invalidate previous unused codes for this email
  await prisma.authCode.updateMany({
    where: { email: normalizedEmail, usedAt: null },
    data: { usedAt: new Date() },
  });

  // Save the code
  await prisma.authCode.create({
    data: {
      code,
      email: normalizedEmail,
      userId: user.id,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    },
  });

  // Always log in development so you can sign in without email delivery
  if (process.env.NODE_ENV === "development") {
    console.log(`\n  [DEV] Auth code for ${normalizedEmail}: ${code}\n`);
  }

  // Send the code via email
  try {
    await sendAuthCode(normalizedEmail, code);
  } catch (error) {
    console.error("Failed to send email:", error);
  }

  return NextResponse.json({ success: true });
}
