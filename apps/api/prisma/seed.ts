/**
 * Demo seed — RASID_BUILD_SPEC.md §13 ("Karbala Grand Development").
 *
 * M0: this is a runnable stub that connects and reports readiness. The full
 * demo world (org, project "Package 2", zones 1/2/4/5 with known numbers,
 * foreman أبو علي, permit HW-118, the SOS incident, observations, inspections,
 * documents, RFIs) is populated milestone-by-milestone as those entities come
 * online, so every client demo stays reproducible from `pnpm seed:demo`.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.$connect();
  console.log(
    "[seed:demo] connected. Demo data is populated as entities land per milestone (§13).",
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
