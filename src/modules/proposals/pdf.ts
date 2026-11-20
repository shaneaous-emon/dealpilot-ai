import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { formatBDT } from "@/lib/format/money";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface ProposalRenderData {
  id: string;
  proposalNumber: string;
  version: number;
  title: string;
  status: string;
  organizationName: string;
  clientCompanyName: string;
  currency: string;
  subtotal: string;
  discount: string;
  vatPercent: string;
  vatAmount: string;
  totalAmount: string;
  validUntilLabel: string | null;
  sections: { key: string; title: string; content: string }[];
  lineItems: {
    itemType: string;
    title: string;
    description: string | null;
    quantity: string;
    unitPrice: string;
    amount: string;
  }[];
  milestones: { label: string; percent: string; amount: string }[];
}

export function renderProposalHtml(data: ProposalRenderData): string {
  const isFinalApproved = ["approved", "sent", "accepted"].includes(data.status);

  const sectionsHtml = data.sections
    .map(
      (sec) => `
      <section class="section">
        <h2>${escapeHtml(sec.title)}</h2>
        <div class="prose">${escapeHtml(sec.content).replace(/\n/g, "<br/>")}</div>
      </section>`,
    )
    .join("\n");

  const itemsRows = data.lineItems
    .map(
      (item, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(item.itemType)}</td>
        <td>
          <strong>${escapeHtml(item.title)}</strong>
          ${item.description ? `<div class="muted">${escapeHtml(item.description)}</div>` : ""}
        </td>
        <td class="num">${escapeHtml(item.quantity)}</td>
        <td class="num">${escapeHtml(formatBDT(item.unitPrice))}</td>
        <td class="num">${escapeHtml(formatBDT(item.amount))}</td>
      </tr>`,
    )
    .join("\n");

  const milestoneRows = data.milestones
    .map(
      (m) => `
      <tr>
        <td>${escapeHtml(m.label)}</td>
        <td class="num">${escapeHtml(m.percent)}%</td>
        <td class="num">${escapeHtml(formatBDT(m.amount))}</td>
      </tr>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.proposalNumber)} - ${escapeHtml(data.title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 20mm 16mm 20mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Inter', 'Noto Sans Bengali', system-ui, sans-serif;
      color: #171717;
      font-size: 11pt;
      line-height: 1.55;
      margin: 0;
    }
    .watermark {
      position: fixed;
      top: 42%;
      left: 12%;
      transform: rotate(-32deg);
      font-size: 56pt;
      font-weight: 700;
      color: rgba(185, 28, 28, 0.14);
      letter-spacing: 6px;
      pointer-events: none;
      z-index: 9999;
    }
    .header {
      border-bottom: 2px solid #171717;
      padding-bottom: 14px;
      margin-bottom: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .brand { font-size: 10pt; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #666; }
    h1 { font-size: 20pt; margin: 6px 0 4px 0; }
    .meta { font-size: 9.5pt; color: #555; }
    .section { margin-bottom: 18px; page-break-inside: avoid; }
    h2 { font-size: 13pt; border-bottom: 1px solid #e6e6e6; padding-bottom: 4px; margin: 0 0 8px 0; }
    .prose { font-size: 10.5pt; color: #262626; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 9.5pt; }
    th, td { border: 1px solid #e6e6e6; padding: 7px 8px; text-align: left; vertical-align: top; }
    th { background: #f6f6f6; font-weight: 600; }
    .num { text-align: right; white-space: nowrap; }
    .muted { color: #666; font-size: 8.5pt; margin-top: 2px; }
    .totals { width: 280px; margin-left: auto; margin-top: 12px; }
    .totals td { border: none; border-bottom: 1px solid #eee; padding: 5px 4px; }
    .totals tr.grand td { font-weight: 700; font-size: 11pt; border-top: 2px solid #171717; border-bottom: none; }
    .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #e6e6e6; font-size: 8.5pt; color: #666; }
  </style>
</head>
<body>
  ${!isFinalApproved ? '<div class="watermark">DRAFT — NOT APPROVED</div>' : ""}
  <div class="header">
    <div>
      <div class="brand">${escapeHtml(data.organizationName)}</div>
      <h1>${escapeHtml(data.title)}</h1>
      <div class="meta">Prepared for: <strong>${escapeHtml(data.clientCompanyName)}</strong></div>
    </div>
    <div class="meta" style="text-align:right">
      <div><strong>${escapeHtml(data.proposalNumber)}</strong> · v${data.version}</div>
      <div>Status: ${escapeHtml(data.status.toUpperCase())}</div>
      ${data.validUntilLabel ? `<div>Valid until: ${escapeHtml(data.validUntilLabel)}</div>` : ""}
    </div>
  </div>

  ${sectionsHtml}

  <section class="section">
    <h2>Investment &amp; Pricing (${escapeHtml(data.currency)})</h2>
    <table>
      <thead>
        <tr>
          <th style="width:32px">#</th>
          <th>Type</th>
          <th>Item / Scope</th>
          <th class="num">Qty</th>
          <th class="num">Unit Price</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows || '<tr><td colspan="6" class="muted">No line items added yet.</td></tr>'}
      </tbody>
    </table>

    <table class="totals">
      <tr><td>Subtotal</td><td class="num">${escapeHtml(formatBDT(data.subtotal))}</td></tr>
      <tr><td>Discount</td><td class="num">-${escapeHtml(formatBDT(data.discount))}</td></tr>
      <tr><td>VAT (${escapeHtml(data.vatPercent)}%)</td><td class="num">${escapeHtml(formatBDT(data.vatAmount))}</td></tr>
      <tr class="grand"><td>Total</td><td class="num">${escapeHtml(formatBDT(data.totalAmount))}</td></tr>
    </table>
  </section>

  <section class="section">
    <h2>Payment Schedule</h2>
    <table>
      <thead>
        <tr><th>Milestone</th><th class="num">%</th><th class="num">Amount</th></tr>
      </thead>
      <tbody>
        ${milestoneRows}
      </tbody>
    </table>
  </section>

  <div class="footer">
    Confidential commercial proposal by ${escapeHtml(data.organizationName)} · Ref: ${escapeHtml(data.proposalNumber)} v${data.version}
  </div>
</body>
</html>`;
}

async function launchPdfBrowser() {
  if (process.env.CHROME_EXECUTABLE_PATH) {
    return chromium.launch({
      headless: true,
      executablePath: process.env.CHROME_EXECUTABLE_PATH,
    });
  }

  try {
    return await chromium.launch({
      headless: true,
      channel: process.env.PW_CHANNEL || "chrome",
    });
  } catch {
    return chromium.launch({ headless: true });
  }
}

export async function generateProposalPdfBuffer(data: ProposalRenderData): Promise<{
  buffer: Buffer;
  storageKey: string;
}> {
  const html = renderProposalHtml(data);
  const browser = await launchPdfBrowser();

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    const pdfUint8 = await page.pdf({
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<div></div>",
      footerTemplate:
        '<div style="font-size:8px;color:#777;width:100%;text-align:center;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
      margin: { top: "18mm", bottom: "18mm", left: "14mm", right: "14mm" },
    });

    const buffer = Buffer.from(pdfUint8);
    const storageBase = process.env.STORAGE_LOCAL_PATH || "./storage";
    const dir = path.join(storageBase, "proposals");
    await mkdir(dir, { recursive: true });
    const filename = `${data.proposalNumber}-v${data.version}-${data.id.slice(0, 8)}.pdf`;
    const storageKey = `proposals/${filename}`;
    await writeFile(path.join(dir, filename), buffer);

    return { buffer, storageKey };
  } finally {
    await browser.close();
  }
}
