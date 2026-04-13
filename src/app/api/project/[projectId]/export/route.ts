import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateAllSQL, type SqlDialect } from "@/lib/sql-export";
import type { SchemaDefinition } from "@/lib/schema-types";
import JSZip from "jszip";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;
  const { dialect } = await req.json();

  if (!["postgresql", "sqlserver", "mysql"].includes(dialect)) {
    return NextResponse.json(
      { error: "Invalid dialect. Use: postgresql, sqlserver, or mysql" },
      { status: 400 }
    );
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.userId },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const schema = project.schema as unknown as SchemaDefinition;
  const files = generateAllSQL(schema, dialect as SqlDialect);

  // Create zip
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.filename, file.content);
  }

  const zipBuffer = await zip.generateAsync({ type: "arraybuffer" });

  return new Response(zipBuffer, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${project.name.replace(/[^a-zA-Z0-9-_]/g, "_")}_${dialect}.zip"`,
    },
  });
}
