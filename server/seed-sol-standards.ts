/**
 * Seed the sol_standards table from SOL/standards-2026.json.
 *
 * The JSON is a flat array of { id, subject, grade, strand, description }
 * matching the sol_standards schema. Existing rows with the same id are
 * updated in place, so re-running after editing the JSON is safe.
 *
 * Usage (from the repo root, against the compose postgres on host port 5439):
 *   DATABASE_URL=postgresql://user:<POSTGRES_PASSWORD>@localhost:5439/studybuddy npx tsx server/seed-sol-standards.ts
 */
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { db, pool } from "./db";
import { solStandards, type InsertSolStandard } from "../shared/schema";

async function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const standards: InsertSolStandard[] = JSON.parse(
    readFileSync(join(root, "SOL", "standards-2026.json"), "utf-8"),
  );

  const bad = standards.filter(
    (s) => !s.id || !s.subject || !s.grade || !s.strand || !s.description,
  );
  if (bad.length > 0) {
    console.error(`${bad.length} entries are missing required fields:`, bad.slice(0, 5));
    process.exit(1);
  }
  const ids = new Set<string>();
  for (const s of standards) {
    if (ids.has(s.id)) {
      console.error(`Duplicate standard id: ${s.id}`);
      process.exit(1);
    }
    ids.add(s.id);
  }

  for (const standard of standards) {
    await db
      .insert(solStandards)
      .values(standard)
      .onConflictDoUpdate({
        target: solStandards.id,
        set: {
          subject: standard.subject,
          grade: standard.grade,
          strand: standard.strand,
          description: standard.description,
        },
      });
  }

  const counts = new Map<string, number>();
  for (const s of standards) {
    const key = `${s.subject} grade ${s.grade}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  console.log(`Seeded ${standards.length} standards:`);
  for (const [key, count] of Array.from(counts.entries()).sort()) {
    console.log(`  ${key}: ${count}`);
  }

  await pool.end();
}

main().catch((error) => {
  console.error("Seeding failed:", error);
  process.exit(1);
});
