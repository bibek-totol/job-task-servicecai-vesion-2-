import type { MetadataRoute } from "next";

const SITE_URL = "https://servicechai.com";

const ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1.0 },
  { path: "/solutions", changeFrequency: "monthly", priority: 0.9 },
  { path: "/solutions/omnichannel-cx", changeFrequency: "monthly", priority: 0.8 },
  { path: "/solutions/agentic-ai", changeFrequency: "monthly", priority: 0.8 },
  { path: "/solutions/agentic-ai/demo", changeFrequency: "monthly", priority: 0.7 },
  { path: "/solutions/back-office-bpm", changeFrequency: "monthly", priority: 0.8 },
  { path: "/solutions/global-capability-centres", changeFrequency: "monthly", priority: 0.8 },
  { path: "/solutions/cx-consulting-analytics", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries", changeFrequency: "monthly", priority: 0.9 },
  { path: "/industries/telecom", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries/banking-financial-services", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries/insurance", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries/microfinance", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries/agri-tech", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries/ed-tech", changeFrequency: "monthly", priority: 0.8 },
  { path: "/industries/e-commerce", changeFrequency: "monthly", priority: 0.8 },
  { path: "/why-bangladesh", changeFrequency: "monthly", priority: 0.9 },
  { path: "/why-bangladesh/cost-comparison", changeFrequency: "monthly", priority: 0.7 },
  { path: "/about", changeFrequency: "monthly", priority: 0.8 },
  { path: "/careers", changeFrequency: "weekly", priority: 0.8 },
  { path: "/careers/apply", changeFrequency: "monthly", priority: 0.6 },
  { path: "/investors", changeFrequency: "monthly", priority: 0.7 },
  { path: "/investors/enquiry", changeFrequency: "monthly", priority: 0.6 },
  { path: "/insights", changeFrequency: "weekly", priority: 0.8 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.8 },
  { path: "/contact/book-a-call", changeFrequency: "monthly", priority: 0.7 },
  { path: "/contact/request-a-proposal", changeFrequency: "monthly", priority: 0.7 },
  { path: "/contact/site-visit", changeFrequency: "monthly", priority: 0.7 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return ROUTES.map(({ path, changeFrequency, priority }) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified,
    changeFrequency,
    priority,
  }));
}
