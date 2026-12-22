import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  buildSignedRfpUrl,
  MAX_RFP_SIZE_BYTES,
  RFP_TTL_DAYS,
  saveRfpFile,
} from "@/lib/rfp-storage";
import { enqueueTeamsNotification, type TeamsFact } from "@/lib/teams-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PDF_MAGIC_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_PATTERN = /^[+\d][\d\s\-()]*$/;

const SUPPORTED_FORMS = new Set([
  "general-enquiry",
  "book-a-call",
  "request-a-proposal",
  "site-visit",
  "ai-demo",
  "investor-enquiry",
  "company-profile",
  "cost-comparison",
]);

const TOPICS = new Set([
  "Customer care",
  "Agentic AI",
  "Back office",
  "Global capability centre",
  "Consulting",
  "Something else",
]);

const VOLUMES = new Set([
  "Under 10,000",
  "10,000–50,000",
  "50,000–250,000",
  "Over 250,000",
  "Not sure",
  // ASCII hyphen fallbacks
  "10,000-50,000",
  "50,000-250,000",
]);

const SERVICES = new Set([
  "Omnichannel CX management",
  "Agentic AI voice & chat",
  "Back office & BPM",
  "Global capability centre",
  "CX consulting & analytics",
]);

const CHANNELS = new Set([
  "Voice inbound",
  "Voice outbound",
  "Chat",
  "Email",
  "Social",
  "Messaging",
  "Back office",
]);

const HOURS = new Set(["Business hours", "Extended hours", "24×7", "24x7"]);
const VISIT_CENTRES = new Set(["Dhaka", "Chattogram", "Both"]);
const VISIT_FORMATS = new Set(["In person", "Video walkthrough"]);
const DEMO_USE_CASES = new Set([
  "Billing and account queries",
  "Document and KYC chasing",
  "Reactivation and surveys",
  "Other",
]);
const DEMO_CHANNELS = new Set(["Voice", "Chat", "Both"]);
const INVESTOR_TYPES = new Set([
  "Venture capital",
  "Private equity",
  "Strategic",
  "Development finance",
  "Angel",
  "Other",
]);
const TEAM_SIZES = new Set([
  "Under 25",
  "25–100",
  "100–500",
  "Over 500",
  "25-100",
  "100-500",
]);

function readText(formData: FormData, key: string, maxLength = 250): string {
  const raw = formData.get(key);
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, maxLength);
}

function readList(formData: FormData, key: string, allowlist: Set<string>): string[] {
  return formData
    .getAll(key)
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter((v) => allowlist.has(v))
    .slice(0, 12);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function createReferenceId(prefix: "SCB" | "RFP"): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

function isPdfHeader(headerBytes: Uint8Array): boolean {
  if (headerBytes.length < PDF_MAGIC_HEADER.length) return false;
  return PDF_MAGIC_HEADER.every((byte, idx) => headerBytes[idx] === byte);
}

function isValidOptionalPhone(phone: string): boolean {
  if (!phone) return true;
  const digits = phone.replace(/\D/g, "");
  return PHONE_CHARS_PATTERN.test(phone) && digits.length >= 7 && digits.length <= 15;
}

function resolvePublicBaseUrl(request: Request): string {
  const explicit = process.env.APP_URL?.trim();
  if (explicit) return explicit;

  const domain = process.env.DOMAIN?.trim();
  if (domain && domain !== ":80") {
    return domain.startsWith("http") ? domain : `https://${domain}`;
  }

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (forwardedProto && forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return new URL(request.url).origin;
}

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request: Request) {
  const webhookUrl = process.env.TEAMS_WEBHOOK_Business?.trim();
  if (!webhookUrl) {
    console.error("[business/submit] Missing TEAMS_WEBHOOK_Business environment variable.");
    return NextResponse.json(
      { error: "Submission service is not configured yet. Please try again later." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return badRequest("Invalid form submission. Please refresh the page and try again.");
  }

  // Honeypot spam trap — silently pretend success
  if (readText(formData, "company_website")) {
    return NextResponse.json({ ok: true }, { status: 202 });
  }

  const formName = readText(formData, "form_name", 60);
  if (!SUPPORTED_FORMS.has(formName)) {
    return badRequest("Unsupported form submission.");
  }

  // Privacy consent check
  if (readText(formData, "consent") !== "yes") {
    return badRequest("Please accept the privacy policy consent checkbox before submitting.");
  }

  // Common fields validated across all 8 business forms
  const name = readText(formData, "name", 120);
  const email = readText(formData, "email", 160);
  const company = readText(formData, "company", 160);
  const country = readText(formData, "country", 100);

  if (!name || name.length < 2) {
    return badRequest("Please enter your name (at least 2 characters).");
  }

  if (!email || !EMAIL_PATTERN.test(email)) {
    return badRequest("Please enter a valid email address (e.g. name@example.com).");
  }

  const referenceId = createReferenceId(
    formName === "request-a-proposal" ? "RFP" : "SCB"
  );

  let title = "";
  let subtitle = "";
  let facts: TeamsFact[] = [];
  let rfpDownloadUrl: string | null = null;
  let rfpExpiresLabel: string | null = null;

  switch (formName) {
    case "general-enquiry": {
      const message = readText(formData, "message", 2000);
      if (message.length < 10) {
        return badRequest("Please enter a message (at least 10 characters).");
      }

      title = "New General Enquiry";
      subtitle = `${name}${company ? ` · ${company}` : ""} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "General Enquiry (/contact)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Work Email", value: email },
        { title: "Company", value: company || "Not specified" },
        { title: "Country", value: country || "Not specified" },
        { title: "Message", value: message },
      ];
      break;
    }

    case "book-a-call": {
      const phone = readText(formData, "phone", 40);
      const topic = readText(formData, "topic", 80);
      const volume = readText(formData, "volume", 60);

      if (!company) return badRequest("Please enter your company name.");
      if (!country) return badRequest("Please enter your country.");
      if (!isValidOptionalPhone(phone)) {
        return badRequest("Please enter a valid phone number (7–15 digits, e.g. +880 1712-345678).");
      }
      if (!TOPICS.has(topic)) return badRequest("Please select a valid topic.");
      if (volume && !VOLUMES.has(volume)) {
        return badRequest("Please select a valid monthly contact volume.");
      }

      title = `New Discovery Call Request — ${topic}`;
      subtitle = `${name} · ${company} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "Book a Discovery Call (/contact/book-a-call)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Work Email", value: email },
        { title: "Company", value: company },
        { title: "Country", value: country },
        { title: "Phone", value: phone || "Not provided" },
        { title: "Topic", value: topic },
        { title: "Monthly Volume", value: volume || "Not specified" },
      ];
      break;
    }

    case "request-a-proposal": {
      if (!company) return badRequest("Please enter your company name.");
      if (!country) return badRequest("Please enter your country.");

      const services = readList(formData, "services[]", SERVICES);
      if (services.length === 0) {
        return badRequest("Please select at least one option under “Services needed”.");
      }

      const channels = readList(formData, "channels[]", CHANNELS);
      const languages = readText(formData, "languages", 160);
      const volume = readText(formData, "volume", 100);
      const hours = readText(formData, "hours", 40);
      const startDate = readText(formData, "start_date", 80);
      const notes = readText(formData, "notes", 2000);
      const ndaRequested = readText(formData, "nda") === "yes";

      if (hours && !HOURS.has(hours)) {
        return badRequest("Please select a valid hours-of-cover option.");
      }

      // Optional RFP file upload: strictly PDF only, max 5 MB, %PDF- magic bytes check
      let rfpFileSummary = "None uploaded";
      const rfpEntry = formData.get("rfp_file");
      if (rfpEntry instanceof File && rfpEntry.size > 0) {
        if (rfpEntry.size > MAX_RFP_SIZE_BYTES) {
          return NextResponse.json(
            { error: "Your RFP file must be 5 MB or smaller." },
            { status: 413 }
          );
        }

        const fileName = rfpEntry.name.trim();
        const hasPdfExt = fileName.toLowerCase().endsWith(".pdf");
        const hasValidMime =
          rfpEntry.type === "" || rfpEntry.type === "application/pdf";

        if (!hasPdfExt || !hasValidMime) {
          return badRequest("Only PDF (.pdf) files are allowed for RFP uploads.");
        }

        const fileBuffer = Buffer.from(await rfpEntry.arrayBuffer());
        if (!isPdfHeader(fileBuffer.subarray(0, 5))) {
          return badRequest("The uploaded file does not appear to be a valid PDF document.");
        }

        try {
          const saved = await saveRfpFile(referenceId, fileName, fileBuffer);
          rfpDownloadUrl = buildSignedRfpUrl(
            resolvePublicBaseUrl(request),
            referenceId,
            saved.expiresAt
          );
          rfpExpiresLabel = new Date(saved.expiresAt).toLocaleDateString("en-GB", {
            timeZone: "Asia/Dhaka",
            dateStyle: "medium",
          });
          rfpFileSummary = `${fileName} (${formatBytes(rfpEntry.size)})`;
        } catch (err: unknown) {
          console.error("[business/submit] Failed to save RFP PDF:", err);
          return NextResponse.json(
            { error: "Could not save your RFP file. Please try again later." },
            { status: 500 }
          );
        }
      }

      title = `New Proposal / RFP Request — ${company}`;
      subtitle = `${name} · ${country} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "Request a Proposal (/contact/request-a-proposal)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Work Email", value: email },
        { title: "Company", value: company },
        { title: "Country", value: country },
        { title: "Services Needed", value: services.join(", ") },
        { title: "Channels", value: channels.length > 0 ? channels.join(", ") : "Not specified" },
        { title: "Languages", value: languages || "Not specified" },
        { title: "Volume / FTE", value: volume || "Not specified" },
        { title: "Hours of Cover", value: hours || "Not specified" },
        { title: "Target Start Date", value: startDate || "Not specified" },
        { title: "NDA Requested", value: ndaRequested ? "Yes" : "No" },
        { title: "RFP File", value: rfpFileSummary },
        ...(rfpExpiresLabel
          ? [{ title: "RFP Auto-Deletes", value: `${rfpExpiresLabel} (${RFP_TTL_DAYS}-day TTL)` }]
          : []),
        ...(notes ? [{ title: "Additional Notes", value: notes }] : []),
      ];
      break;
    }

    case "site-visit": {
      const dates = readText(formData, "dates", 120);
      const centre = readText(formData, "centre", 40);
      const format = readText(formData, "format", 40);
      const visitors = readText(formData, "visitors", 20);
      const auditNotes = readText(formData, "audit_notes", 1500);

      if (!company) return badRequest("Please enter your company name.");
      if (!dates) return badRequest("Please enter your preferred dates.");
      if (!VISIT_CENTRES.has(centre)) return badRequest("Please select a delivery centre.");
      if (format && !VISIT_FORMATS.has(format)) {
        return badRequest("Please select a valid visit format.");
      }
      if (visitors) {
        const count = Number(visitors);
        if (!Number.isInteger(count) || count < 1 || count > 20) {
          return badRequest("Number of visitors must be a whole number between 1 and 20.");
        }
      }

      title = `New Site Visit Request — ${centre}`;
      subtitle = `${name} · ${company} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "Book a Site Visit (/contact/site-visit)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Work Email", value: email },
        { title: "Company", value: company },
        { title: "Preferred Dates", value: dates },
        { title: "Centre", value: centre },
        { title: "Format", value: format || "Not specified" },
        { title: "Visitors", value: visitors || "Not specified" },
        ...(auditNotes ? [{ title: "Audit / Visit Notes", value: auditNotes }] : []),
      ];
      break;
    }

    case "ai-demo": {
      const useCase = readText(formData, "use_case", 80);
      const language = readText(formData, "language", 80);
      const channel = readText(formData, "channel", 30);

      if (!company) return badRequest("Please enter your company name.");
      if (!DEMO_USE_CASES.has(useCase)) return badRequest("Please select a valid use case.");
      if (!language) return badRequest("Please enter your preferred demo language.");
      if (channel && !DEMO_CHANNELS.has(channel)) {
        return badRequest("Please select a valid channel option.");
      }

      title = `New Agentic AI Demo Request — ${useCase}`;
      subtitle = `${name} · ${company} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "Agentic AI Demo (/solutions/agentic-ai/demo)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Work Email", value: email },
        { title: "Company", value: company },
        { title: "Country", value: country || "Not specified" },
        { title: "Use Case", value: useCase },
        { title: "Demo Language", value: language },
        { title: "Channel", value: channel || "Not specified" },
      ];
      break;
    }

    case "investor-enquiry": {
      const organisation = readText(formData, "organisation", 160);
      const investorType = readText(formData, "investor_type", 60);
      const message = readText(formData, "message", 2000);

      if (!organisation) return badRequest("Please enter your organisation name.");
      if (investorType && !INVESTOR_TYPES.has(investorType)) {
        return badRequest("Please select a valid investor type.");
      }
      if (message.length < 10) {
        return badRequest("Please enter a message (at least 10 characters).");
      }

      title = `New Investor Enquiry — ${organisation}`;
      subtitle = `${name}${investorType ? ` · ${investorType}` : ""} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "Investor Enquiry (/investors/enquiry)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Email", value: email },
        { title: "Organisation", value: organisation },
        { title: "Investor Type", value: investorType || "Not specified" },
        { title: "Country", value: country || "Not specified" },
        { title: "Message", value: message },
      ];
      break;
    }

    case "company-profile": {
      if (!company) return badRequest("Please enter your company name.");

      title = "Company Profile Download Request";
      subtitle = `${name} · ${company} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "Company Profile (/insights)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Work Email", value: email },
        { title: "Company", value: company },
      ];
      break;
    }

    case "cost-comparison": {
      const teamSize = readText(formData, "team_size", 40);
      if (!company) return badRequest("Please enter your company name.");
      if (!country) return badRequest("Please enter your country.");
      if (teamSize && !TEAM_SIZES.has(teamSize)) {
        return badRequest("Please select a valid team size range.");
      }

      title = "Cost Comparison Download Request";
      subtitle = `${name} · ${company} · Ref: ${referenceId}`;
      facts = [
        { title: "Form", value: "Cost Comparison (/why-bangladesh/cost-comparison)" },
        { title: "Reference ID", value: referenceId },
        { title: "Name", value: name },
        { title: "Work Email", value: email },
        { title: "Company", value: company },
        { title: "Country", value: country },
        { title: "Approximate Team Size", value: teamSize || "Not specified" },
      ];
      break;
    }
  }

  const submittedAt = new Date().toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
  facts.push({ title: "Submitted (BST)", value: submittedAt });

  let queued: { accepted: boolean; queueDepth: number };
  try {
    queued = await enqueueTeamsNotification({
      id: referenceId,
      title,
      subtitle,
      facts,
      webhookKey: "BUSINESS",
      actions: rfpDownloadUrl
        ? [{ title: "Open RFP (PDF)", url: rfpDownloadUrl }]
        : undefined,
      note: rfpExpiresLabel
        ? rfpDownloadUrl
          ? `RFP link expires automatically on ${rfpExpiresLabel} (${RFP_TTL_DAYS} days), when the PDF is deleted from the server.`
          : "Set SITE_PASSWORD_SECRET to generate a signed Open RFP link."
        : undefined,
    });
  } catch (err: unknown) {
    console.error("[business/submit] Failed to enqueue Teams notification:", err);
    return NextResponse.json(
      { error: "Could not queue your submission. Please try again later." },
      { status: 500 }
    );
  }

  if (!queued.accepted) {
    return NextResponse.json(
      { error: "We are experiencing high submission volume. Please try again in a moment." },
      { status: 503 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      referenceId,
      queued: true,
    },
    { status: 202 }
  );
}
