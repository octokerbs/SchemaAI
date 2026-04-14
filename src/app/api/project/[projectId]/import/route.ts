import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { introspectDatabase, type DbConnectionConfig } from "@/lib/db-introspect";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;
  const config: DbConnectionConfig = await req.json();

  // Validate required fields
  if (!config.driver || !config.host || !config.database || !config.username) {
    return NextResponse.json(
      { error: "Missing required fields: driver, host, database, username" },
      { status: 400 }
    );
  }

  // Verify project ownership
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.userId },
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    const schema = await introspectDatabase(config);

    // Save the imported schema
    await prisma.project.update({
      where: { id: projectId },
      data: { schema: schema as object },
    });

    return NextResponse.json(schema);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Connection failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
