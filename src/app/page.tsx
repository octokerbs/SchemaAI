import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4">
      <div className="max-w-2xl text-center space-y-8">
        <div className="space-y-4">
          <h1 className="text-5xl font-bold tracking-tight">
            Schema<span className="text-primary">AI</span>
          </h1>
          <p className="text-xl text-muted-foreground">
            Design database schemas through conversation.
            <br />
            The heart of modern software production.
          </p>
        </div>

        <div className="space-y-3 text-muted-foreground text-sm">
          <p>Describe your app. Watch the schema build itself.</p>
          <p>Export production-ready SQL for Postgres, SQL Server, or MySQL.</p>
        </div>

        <Link
          href="/login"
          className="inline-flex items-center justify-center rounded-lg bg-primary px-8 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Get Started
        </Link>
      </div>
    </div>
  );
}
