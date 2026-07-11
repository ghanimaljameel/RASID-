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

  const orgAdmin = await prisma.user.findUnique({
    where: { phone: "+9647700000002" },
  });

  const foreman = await prisma.user.upsert({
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

  // Demo project "Package 2" with zones 1/2/4/5 (spec §13).
  const project = await prisma.project.upsert({
    where: { id: "proj-p2" },
    update: {},
    create: {
      id: "proj-p2",
      orgId: karbala.id,
      name: "Package 2",
      nameAr: "الحزمة 2",
      code: "KGD-P2",
      location: "Karbala",
      status: "ACTIVE",
      currency: "IQD",
    },
  });

  const zoneDefs = [
    { id: "zone-1", name: "Zone 1", nameAr: "المنطقة 1", sortOrder: 1 },
    { id: "zone-2", name: "Zone 2", nameAr: "المنطقة 2", sortOrder: 2 },
    { id: "zone-4", name: "Zone 4", nameAr: "المنطقة 4", sortOrder: 4 },
    { id: "zone-5", name: "Zone 5", nameAr: "المنطقة 5", sortOrder: 5 },
  ];
  for (const z of zoneDefs) {
    await prisma.zone.upsert({
      where: { id: z.id },
      update: {},
      create: { projectId: project.id, ...z },
    });
  }

  await prisma.crewMember.upsert({
    where: { id: "crew-1" },
    update: {},
    create: {
      id: "crew-1",
      projectId: project.id,
      zoneId: "zone-4",
      fullName: "Hassan Kadhim",
      trade: "rebar",
      badgeNo: "KGD-0142",
    },
  });

  // Open tasks for أبو علي in Zone 4 so the field-app Home has work to show.
  const createdById = orgAdmin?.id ?? foreman.id;
  const taskDefs = [
    {
      id: "task-1",
      title: "Fix rebar spacing in grid C",
      titleAr: "تصحيح تباعد حديد التسليح في المحور C",
    },
    {
      id: "task-2",
      title: "Clear formwork debris, level 3",
      titleAr: "إزالة مخلفات القوالب، الطابق 3",
    },
  ];
  for (const t of taskDefs) {
    await prisma.task.upsert({
      where: { id: t.id },
      update: {},
      create: {
        id: t.id,
        projectId: project.id,
        zoneId: "zone-4",
        title: t.title,
        titleAr: t.titleAr,
        assigneeId: foreman.id,
        createdById,
      },
    });
  }

  console.log(
    "[seed:demo] ready: orgs, users, project Package 2 (zones 1/2/4/5), crew, tasks for أبو علي.",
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
