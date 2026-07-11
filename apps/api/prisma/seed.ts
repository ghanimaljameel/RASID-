/**
 * Demo seed — RASID_BUILD_SPEC.md §13 ("Karbala Grand Development").
 *
 * Idempotent. M1 populates the tenancy roots and login-able users; project
 * scope (zones, permits, the HW-118 story, etc.) is added as those entities
 * land per milestone, so `pnpm seed:demo` stays reproducible throughout.
 *
 * Demo credentials (dev only):
 *   SUPER_ADMIN  email admin@raqib.iq        password raqib1234
 *   ORG_ADMIN    email owner@karbala.iq      password owner1234
 *   FOREMAN      phone +9647701111111        pin 123456   (أبو علي)
 */
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const hash = (s: string) => bcrypt.hash(s, 10);

async function main() {
  const raqib = await prisma.org.upsert({
    where: { id: "org-raqib" },
    update: {},
    create: { id: "org-raqib", name: "Raqib", nameAr: "رقيب" },
  });

  const karbala = await prisma.org.upsert({
    where: { id: "org-karbala" },
    update: {},
    create: {
      id: "org-karbala",
      name: "Karbala Grand Development",
      nameAr: "كربلاء الكبرى للتطوير",
    },
  });

  await prisma.user.upsert({
    where: { phone: "+9647700000001" },
    update: {},
    create: {
      orgId: raqib.id,
      role: Role.SUPER_ADMIN,
      fullName: "Raqib Admin",
      fullNameAr: "مدير رقيب",
      phone: "+9647700000001",
      email: "admin@raqib.iq",
      passwordHash: await hash("raqib1234"),
    },
  });

  await prisma.user.upsert({
    where: { phone: "+9647700000002" },
    update: {},
    create: {
      orgId: karbala.id,
      role: Role.ORG_ADMIN,
      fullName: "Project Owner",
      fullNameAr: "مالك المشروع",
      phone: "+9647700000002",
      email: "owner@karbala.iq",
      passwordHash: await hash("owner1234"),
    },
  });

  await prisma.user.upsert({
    where: { phone: "+9647701111111" },
    update: {},
    create: {
      orgId: karbala.id,
      role: Role.FOREMAN,
      fullName: "Abu Ali",
      fullNameAr: "أبو علي",
      phone: "+9647701111111",
      pinHash: await hash("123456"),
    },
  });

  console.log("[seed:demo] orgs + login users ready (Raqib, Karbala Grand Development).");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
