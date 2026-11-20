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
    create: { key: "schema_phase", value: "8" },
    update: { value: "8" },
  });

  // Seed default Pipeline & 6 stages
  let defaultPipeline = await prisma.pipeline.findFirst({
    where: { organizationId: org.id, isDefault: true },
  });
  if (!defaultPipeline) {
    defaultPipeline = await prisma.pipeline.create({
      data: {
        organizationId: org.id,
        name: "Sales Pipeline",
        isDefault: true,
        isActive: true,
      },
    });
    const stages = [
      { name: "Requirement Analysis", sortOrder: 1, probabilityDefault: 20, isWon: false, isLost: false },
      { name: "Proposal Pending", sortOrder: 2, probabilityDefault: 35, isWon: false, isLost: false },
      { name: "Proposal Sent", sortOrder: 3, probabilityDefault: 50, isWon: false, isLost: false },
      { name: "Follow-up / Negotiation", sortOrder: 4, probabilityDefault: 70, isWon: false, isLost: false },
      { name: "Won", sortOrder: 5, probabilityDefault: 100, isWon: true, isLost: false },
      { name: "Lost", sortOrder: 6, probabilityDefault: 0, isWon: false, isLost: true },
    ];
    for (const s of stages) {
      await prisma.pipelineStage.create({
        data: { organizationId: org.id, pipelineId: defaultPipeline.id, ...s },
      });
    }
  }

  // Seed default Proposal Template ("Corporate Website Proposal")
  const existingTemplate = await prisma.proposalTemplate.findFirst({
    where: { organizationId: org.id, name: "Corporate Website Proposal" },
  });
  if (!existingTemplate) {
    const sections = [
      { key: "executive_overview", title: "Executive Overview", aiEnabled: true, required: true, defaultContent: "We are pleased to present this proposal tailored to your organization's digital goals." },
      { key: "project_understanding", title: "Project Understanding", aiEnabled: true, required: true, defaultContent: "Summary of client objectives, target audience, and business challenges." },
      { key: "proposed_solution", title: "Proposed Solution", aiEnabled: true, required: true, defaultContent: "Modern, fast, responsive corporate digital presence built with scalable architecture." },
      { key: "sitemap_inventory", title: "Sitemap / Page Inventory", aiEnabled: true, required: true, defaultContent: "Home, About Us, Services/Solutions, Portfolio/Projects, News/Insights, Career, Contact." },
      { key: "functional_scope", title: "Functional Scope", aiEnabled: true, required: true, defaultContent: "CMS management, inquiry capture, SEO structure, security hardening, and analytics." },
      { key: "technical_approach", title: "Technical Approach", aiEnabled: true, required: false, defaultContent: "Clean modular stack, mobile-first layout, WCAG accessibility, and automated backups." },
      { key: "deliverables", title: "Deliverables", aiEnabled: true, required: true, defaultContent: "UI/UX design, frontend & backend build, CMS training, QA report, and production launch." },
      { key: "project_timeline", title: "Project Timeline", aiEnabled: true, required: true, defaultContent: "Week 1–2 Discovery & UI/UX, Week 3–5 Development, Week 6 QA & Launch." },
      { key: "support_warranty", title: "Support & Warranty", aiEnabled: false, required: true, defaultContent: "90-day post-launch warranty for bug fixes; optional annual maintenance SLA available." },
      { key: "assumptions_exclusions", title: "Assumptions & Exclusions", aiEnabled: false, required: false, defaultContent: "Third-party paid licenses, stock assets, and domain/hosting fees unless listed in pricing." },
      { key: "terms_conditions", title: "Terms & Conditions", aiEnabled: false, required: true, defaultContent: "Proposal valid for 30 days. Payments due against milestone sign-offs." },
      { key: "about_dcastalia", title: "About Dcastalia", aiEnabled: false, required: false, defaultContent: "Dcastalia Limited is a full-service software and digital engineering agency based in Dhaka." },
    ];
    await prisma.proposalTemplate.create({
      data: {
        organizationId: org.id,
        name: "Corporate Website Proposal",
        serviceType: "Corporate Website",
        sectionsJson: sections,
        version: 1,
        isActive: true,
      },
    });
  }

  // Seed default approved Knowledge Base document
  const existingKb = await prisma.knowledgeDocument.findFirst({
    where: { organizationId: org.id, title: "Dcastalia Corporate Profile & Web Playbook" },
  });
  if (!existingKb) {
    await prisma.knowledgeDocument.create({
      data: {
        organizationId: org.id,
        title: "Dcastalia Corporate Profile & Web Playbook",
        category: "playbook",
        version: 1,
        status: "approved",
        content:
          "Dcastalia Limited (Dhaka, Bangladesh) builds high-performance corporate websites, real estate portals, e-commerce platforms, custom software, and enterprise web applications. Key discovery questions: current website pain points, target launch date, CMS editing needs, integrations (ERP/CRM), and lead capture goals.",
        uploadedById: ownerUser.id,
      },
    });
  }

  // Seed default industries (global)
  const defaultIndustries = [
    "Real Estate",
    "Manufacturing",
    "Financial Services",
    "Healthcare",
    "Education",
    "Retail & E-commerce",
    "FMCG",
    "Technology",
    "Telecommunications",
    "Hospitality",
    "Corporate/Conglomerate",
    "Others",
  ];
  for (const name of defaultIndustries) {
    const existing = await prisma.industry.findFirst({ where: { organizationId: null, name } });
    if (!existing) {
      await prisma.industry.create({ data: { organizationId: null, name } });
    }
  }

  // Seed default lead sources for org
  const defaultSources = [
    "Website Inquiry",
    "LinkedIn",
    "Facebook",
    "Referral",
    "Cold Calling",
    "Email Outreach",
    "Networking Event",
    "Existing Client",
    "Other",
  ];
  for (const name of defaultSources) {
    const existing = await prisma.leadSource.findFirst({ where: { organizationId: org.id, name } });
    if (!existing) {
      await prisma.leadSource.create({
        data: { organizationId: org.id, name, sourceType: name },
      });
    }
  }

  // Seed default service options for org
  const defaultServices = [
    "Corporate Website",
    "Real Estate Website",
    "E-commerce",
    "Mobile App",
    "Custom Software",
    "ERP",
    "UI/UX",
    "SEO",
    "Digital Marketing",
    "Portal",
  ];
  for (const name of defaultServices) {
    const existing = await prisma.serviceOption.findFirst({
      where: { organizationId: org.id, name },
    });
    if (!existing) {
      await prisma.serviceOption.create({ data: { organizationId: org.id, name } });
    }
  }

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
