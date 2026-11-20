import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient } from "../src/generated/prisma/client";
import { PERMISSION_CATALOGUE, ROLE_PRESETS, type RoleKey } from "../src/lib/permissions/catalogue";
import { DEFAULT_WORKSPACE_SETTINGS } from "../src/lib/permissions";

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(process.env.DATABASE_URL!) });

export async function seedRolesAndPermissions(client: PrismaClient) {
  const permissionMap = new Map<string, string>();

  for (const perm of PERMISSION_CATALOGUE) {
    const upserted = await client.permission.upsert({
      where: { key: perm.key },
      create: { key: perm.key, description: perm.description },
      update: { description: perm.description },
    });
    permissionMap.set(perm.key, upserted.id);
  }

  const roleMap = new Map<RoleKey, string>();

  for (const [key, preset] of Object.entries(ROLE_PRESETS) as [
    RoleKey,
    (typeof ROLE_PRESETS)[RoleKey],
  ][]) {
    let role = await client.role.findFirst({
      where: { isSystem: true, organizationId: null, key },
    });

    if (!role) {
      role = await client.role.create({
        data: {
          key,
          name: preset.name,
          isSystem: true,
          organizationId: null,
        },
      });
    } else if (role.name !== preset.name) {
      role = await client.role.update({
        where: { id: role.id },
        data: { name: preset.name },
      });
    }

    roleMap.set(key, role.id);

    // Sync system preset role permissions
    const desiredIds = preset.permissions
      .map((pKey) => permissionMap.get(pKey))
      .filter((id): id is string => Boolean(id));

    await client.rolePermission.deleteMany({
      where: { roleId: role.id, permissionId: { notIn: desiredIds } },
    });

    for (const permissionId of desiredIds) {
      await client.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        create: { roleId: role.id, permissionId },
        update: {},
      });
    }
  }

  return { permissionMap, roleMap };
}

async function main() {
  const { roleMap } = await seedRolesAndPermissions(prisma);

  const ownerRoleId = roleMap.get("owner")!;

  // First workspace: Dcastalia Limited
  const org = await prisma.organization.upsert({
    where: { slug: "dcastalia" },
    create: {
      name: "Dcastalia Limited",
      slug: "dcastalia",
      timezone: "Asia/Dhaka",
      defaultCurrency: "BDT",
      locale: "en",
      industry: "Technology",
      settingsJson: DEFAULT_WORKSPACE_SETTINGS as unknown as object,
    },
    update: {},
  });

  // First Owner account (idempotent; does not overwrite password if user already exists)
  const ownerEmail = (process.env.SEED_OWNER_EMAIL || "emon@dcastalia.com").toLowerCase().trim();
  const ownerName = process.env.SEED_OWNER_NAME || "Emon";
  const ownerPassword = process.env.SEED_OWNER_PASSWORD || "DealPilot@2026";

  let ownerUser = await prisma.user.findUnique({ where: { email: ownerEmail } });
  let createdOwner = false;

  if (!ownerUser) {
    const passwordHash = await hashPassword(ownerPassword);
    ownerUser = await prisma.user.create({
      data: {
        name: ownerName,
        email: ownerEmail,
        emailVerified: true,
        status: "active",
      },
    });
    await prisma.account.create({
      data: {
        userId: ownerUser.id,
        accountId: ownerUser.id,
        providerId: "credential",
        password: passwordHash,
      },
    });
    createdOwner = true;
  } else {
    // Ensure Better Auth credential accountId matches user.id
    await prisma.account.updateMany({
      where: { userId: ownerUser.id, providerId: "credential", accountId: { not: ownerUser.id } },
      data: { accountId: ownerUser.id },
    });
  }

  await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: org.id,
        userId: ownerUser.id,
      },
    },
    create: {
      organizationId: org.id,
      userId: ownerUser.id,
      roleId: ownerRoleId,
      status: "active",
      joinedAt: new Date(),
    },
    update: {
      status: "active",
    },
  });

  await prisma.appMeta.upsert({
    where: { key: "schema_phase" },
    create: { key: "schema_phase", value: "1" },
    update: { value: "1" },
  });

  console.log(`Seed complete: workspace="${org.name}" (${org.slug}), roles=${roleMap.size}`);
  if (createdOwner) {
    console.log(`Initial Owner created: ${ownerEmail} (password from SEED_OWNER_PASSWORD or default)`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
