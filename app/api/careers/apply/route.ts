import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  buildSignedCvUrl,
  CV_TTL_DAYS,
  MAX_CV_SIZE_BYTES,
  saveCvFile,
} from "@/lib/cv-storage";
import { enqueueTeamsNotification } from "@/lib/teams-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PDF_MAGIC_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_PATTERN = /^[+\d][\d\s\-()]*$/;

const ALLOWED_ROLES = new Set([
  "CX associates",
  "Team leaders and floor supervisors",
  "Quality analysts and coaches",
  "Trainers and learning specialists",
  "Workforce management analysts",
  "IT, network and information security",
  "Business support",
]);

const ALLOWED_CENTRES = new Set(["Dhaka", "Chattogram", "Either"]);

const ALLOWED_EDUCATION = new Set([
  "HSC or equivalent",
  "Diploma",
  "Bachelor’s (in progress)",
  "Bachelor’s",
  "Master’s or above",
  "Bachelor's (in progress)",
  "Bachelor's",
  "Master's or above",
]);

function readText(formData: FormData, key: string, maxLength = 200): string {
  const raw = formData.get(key);
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, maxLength);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function createApplicationId(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SC-${datePart}-${randPart}`;
}

function isPdfHeader(headerBytes: Uint8Array): boolean {
  if (headerBytes.length < PDF_MAGIC_HEADER.length) return false;
  return PDF_MAGIC_HEADER.every((byte, idx) => headerBytes[idx] === byte);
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

export async function POST(request: Request) {
  const webhookUrl = process.env.TEAMS_WEBHOOK_HR?.trim();
  if (!webhookUrl) {
    console.error("[careers/apply] Missing TEAMS_WEBHOOK_HR environment variable.");
    return NextResponse.json(
      { error: "Application service is not configured yet. Please try again later." },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid form submission. Please refresh the page and try again." },
      { status: 400 }
    );
  }

  // Honeypot spam trap — silently pretend success
  if (readText(formData, "company_website")) {
    return NextResponse.json({ ok: true }, { status: 202 });
  }

  // Privacy consent check
  if (readText(formData, "consent") !== "yes") {
    return NextResponse.json(
      { error: "Please accept the privacy policy consent checkbox before submitting." },
      { status: 400 }
    );
  }

  // Required text fields
  const name = readText(formData, "name", 120);
  const phone = readText(formData, "phone", 40);
  const email = readText(formData, "email", 160);
  const role = readText(formData, "role", 120);
  const centre = readText(formData, "centre", 40);
  const education = readText(formData, "education", 80);

  if (!name || !phone || !email || !role || !centre || !education) {
    return NextResponse.json(
      { error: "Please complete all required fields." },
      { status: 400 }
    );
  }

  const phoneDigits = phone.replace(/\D/g, "");
  if (!PHONE_CHARS_PATTERN.test(phone) || phoneDigits.length < 7 || phoneDigits.length > 15) {
    return NextResponse.json(
      { error: "Please enter a valid mobile number" },
      { status: 400 }
    );
  }

  if (!EMAIL_PATTERN.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address (e.g. name@example.com)." },
      { status: 400 }
    );
  }

  if (!ALLOWED_ROLES.has(role) || !ALLOWED_CENTRES.has(centre) || !ALLOWED_EDUCATION.has(education)) {
    return NextResponse.json(
      { error: "Please select valid options for role, centre, and education." },
      { status: 400 }
    );
  }

  // Optional fields
  const shifts = formData
    .getAll("shifts[]")
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 6);
  const languages = readText(formData, "languages", 160);
  const source = readText(formData, "source", 80);

  // Strict CV validation: PDF only, max 2.5 MB, %PDF- magic bytes check
  const cvEntry = formData.get("cv");
  if (!(cvEntry instanceof File) || cvEntry.size === 0) {
    return NextResponse.json(
      { error: "Please upload your CV as a PDF file." },
      { status: 400 }
    );
  }

  if (cvEntry.size > MAX_CV_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Your CV must be 2.5 MB or smaller." },
      { status: 413 }
    );
  }

  const fileName = cvEntry.name.trim();
  const hasPdfExt = fileName.toLowerCase().endsWith(".pdf");
  const hasValidMime = cvEntry.type === "" || cvEntry.type === "application/pdf";

  if (!hasPdfExt || !hasValidMime) {
    return NextResponse.json(
      { error: "Only PDF (.pdf) files are allowed for CV uploads." },
      { status: 400 }
    );
  }

  const fileBuffer = Buffer.from(await cvEntry.arrayBuffer());
  if (!isPdfHeader(fileBuffer.subarray(0, 5))) {
    return NextResponse.json(
      { error: "The uploaded file does not appear to be a valid PDF document." },
      { status: 400 }
    );
  }

  const applicationId = createApplicationId();

  // Save PDF to server storage (with 30-day automatic TTL cleanup)
  let expiresAt: number;
  try {
    const saved = await saveCvFile(applicationId, fileName, fileBuffer);
    expiresAt = saved.expiresAt;
  } catch (err: unknown) {
    console.error("[careers/apply] Failed to save CV PDF:", err);
    return NextResponse.json(
      { error: "Could not save your CV file. Please try again later." },
      { status: 500 }
    );
  }

  const baseUrl = resolvePublicBaseUrl(request);
  const cvDownloadUrl = buildSignedCvUrl(baseUrl, applicationId, expiresAt);

  const submittedAt = new Date().toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const expiresLabel = new Date(expiresAt).toLocaleDateString("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
  });

  const facts = [
    { title: "Application ID", value: applicationId },
    { title: "Full Name", value: name },
    { title: "Role", value: role },
    { title: "Preferred Centre", value: centre },
    { title: "Mobile", value: phone },
    { title: "Email", value: email },
    { title: "Highest Education", value: education },
    { title: "Shift Availability", value: shifts.length > 0 ? shifts.join(", ") : "Not specified" },
    { title: "Languages", value: languages || "Not specified" },
    { title: "Source", value: source || "Not specified" },
    { title: "CV File", value: `${fileName} (${formatBytes(cvEntry.size)})` },
    { title: "CV Auto-Deletes", value: `${expiresLabel} (${CV_TTL_DAYS}-day TTL)` },
    { title: "Submitted (BST)", value: submittedAt },
  ];

  // Persist job to disk queue & return immediately without waiting on Microsoft Teams
  let queued: { accepted: boolean; queueDepth: number };
  try {
    queued = await enqueueTeamsNotification({
      id: applicationId,
      title: `New Job Application — ${role}`,
      subtitle: `${name} · ${centre} · Ref: ${applicationId}`,
      facts,
      webhookKey: "HR",
      actions: cvDownloadUrl
        ? [{ title: "Open CV (PDF)", url: cvDownloadUrl }]
        : undefined,
      note: cvDownloadUrl
        ? `CV link expires automatically on ${expiresLabel} (${CV_TTL_DAYS} days), when the PDF is deleted from the server.`
        : "Set SITE_PASSWORD_SECRET to generate a signed Open CV link.",
    });
  } catch (err: unknown) {
    console.error("[careers/apply] Failed to enqueue Teams notification:", err);
    return NextResponse.json(
      { error: "Could not queue your application. Please try again later." },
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
      applicationId,
      queued: true,
    },
    { status: 202 }
  );
}
