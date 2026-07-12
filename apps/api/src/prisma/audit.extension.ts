import { Prisma, PrismaClient } from "@prisma/client";
import { currentUser } from "../common/request-context";

const MUTATIONS = new Set([
  "create",
  "createMany",
  "update",
  "updateMany",
  "upsert",
  "delete",
  "deleteMany",
]);

function extractId(result: unknown): string {
  if (result && typeof result === "object" && "id" in result) {
    return String((result as { id: unknown }).id);
  }
  return "(many)";
}

/**
 * Prisma client extension that appends an AuditLog row after every successful
 * mutation (spec §5 — "the audit trail is a product feature"). The actor + org
 * come from the async request context; unattributed mutations (seeds, system
 * jobs) are skipped. AuditLog writes go through the base client, so they are
 * never themselves audited and cannot recurse.
 *
 * before-images are not captured in M1 (see DECISIONS.md); `after` holds the
 * mutation result for single-record operations.
 */
export function auditExtension(base: PrismaClient) {
  return Prisma.defineExtension((client) =>
    client.$extends({
      name: "audit",
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            const result = await query(args);

            // Skip audit bookkeeping tables to avoid noise/recursion.
            if (
              model === "AuditLog" ||
              model === "SyncOp" ||
              model === "SyncCursor" ||
              !MUTATIONS.has(operation)
            ) {
              return result;
            }
            const actor = currentUser();
            if (!actor) return result;

            try {
              await base.auditLog.create({
                data: {
                  orgId: actor.orgId,
                  actorId: actor.userId,
                  action: operation,
                  entity: model,
                  entityId: extractId(result),
                  after:
                    operation === "deleteMany" || operation === "updateMany"
                      ? undefined
                      : (result as Prisma.InputJsonValue),
                },
              });
            } catch {
              // Auditing must never break the primary mutation.
            }
            return result;
          },
        },
      },
    }),
  );
}
