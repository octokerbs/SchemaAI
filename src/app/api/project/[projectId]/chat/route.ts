import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ai, MODEL } from "@/lib/gemini";
import { SYSTEM_PROMPT } from "@/lib/schema-prompt";
import { buildProjectContext } from "@/lib/schema-context";
import type { SchemaDefinition } from "@/lib/schema-types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await params;
  const { message } = await req.json();

  if (!message || typeof message !== "string") {
    return NextResponse.json(
      { error: "Message is required" },
      { status: 400 }
    );
  }

  // Load project
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.userId },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
        take: 50,
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const currentSchema = project.schema as unknown as SchemaDefinition;

  // Save user message
  await prisma.chatMessage.create({
    data: {
      role: "user",
      content: message,
      projectId,
    },
  });

  // Build the persistent context document (like GEMINI.md)
  const projectContext = buildProjectContext(
    project.name,
    project.context || "",
    currentSchema
  );

  // Build full system instruction with project context
  const fullSystemPrompt = `${SYSTEM_PROMPT}\n\n---\n\n${projectContext}`;

  // Build conversation history for Gemini
  const history = project.messages.map((msg) => ({
    role: msg.role === "user" ? ("user" as const) : ("model" as const),
    parts: [{ text: msg.content }],
  }));

  // Add current message with schema context
  const userMessage = `Current schema state:\n\`\`\`json\n${JSON.stringify(currentSchema, null, 2)}\n\`\`\`\n\nUser message: ${message}`;

  const contents = [
    ...history,
    { role: "user" as const, parts: [{ text: userMessage }] },
  ];

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const response = await ai.models.generateContentStream({
          model: MODEL,
          contents,
          config: {
            systemInstruction: fullSystemPrompt,
            responseMimeType: "application/json",
            temperature: 0.7,
          },
        });

        let fullText = "";

        for await (const chunk of response) {
          const text = chunk.text || "";
          fullText += text;

          controller.enqueue(
            encoder.encode(`event: chunk\ndata: ${JSON.stringify({ text })}\n\n`)
          );
        }

        // Parse the complete response
        let explanation = "";
        let newSchema: SchemaDefinition = currentSchema;

        try {
          const parsed = JSON.parse(fullText);
          explanation = parsed.explanation || "";
          if (parsed.schema) {
            newSchema = parsed.schema;
          }
        } catch {
          explanation = fullText;
        }

        // Send the schema update
        controller.enqueue(
          encoder.encode(
            `event: schema\ndata: ${JSON.stringify(newSchema)}\n\n`
          )
        );

        // Send the explanation
        controller.enqueue(
          encoder.encode(
            `event: explanation\ndata: ${JSON.stringify({ explanation })}\n\n`
          )
        );

        // Save model message, update schema, and auto-update project context
        const updatedContext = buildProjectContext(
          project.name,
          project.context || "",
          newSchema
        );

        await prisma.$transaction([
          prisma.chatMessage.create({
            data: {
              role: "model",
              content: explanation,
              schema: newSchema as object,
              projectId,
            },
          }),
          prisma.project.update({
            where: { id: projectId },
            data: {
              schema: newSchema as object,
              context: updatedContext,
            },
          }),
        ]);

        controller.enqueue(encoder.encode(`event: done\ndata: {}\n\n`));
        controller.close();
      } catch (error) {
        const errMsg =
          error instanceof Error ? error.message : "Unknown error";
        controller.enqueue(
          encoder.encode(
            `event: error\ndata: ${JSON.stringify({ error: errMsg })}\n\n`
          )
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
