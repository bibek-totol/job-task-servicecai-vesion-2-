import { buildPageMetadata } from "@/lib/seo";
import type { Metadata } from 'next';
import { IndustryVerticalTemplate, type IndustryConfig } from '@/components/sections/IndustryVerticalTemplate';
import { Todo } from '@/components/ui';

export const metadata: Metadata = buildPageMetadata({
  path: "/industries/insurance",
  title: "Insurance Customer Service Outsourcing | Servicechai",
  description:
    "Policy servicing, claims intake support, renewals and AI-assisted advisory for insurers, delivered from Bangladesh.",
});

const insuranceConfig: IndustryConfig = {
  slug: 'insurance',
  name: 'Insurance',
  h1: 'Service that holds up when it matters',
  intro:
    'Policyholders call when something has gone wrong or a renewal is due. We handle policy enquiries, claims intake and renewal outreach, with AI-assisted advisory for routine questions.',
  audience: 'insurers',
  run: [
    'Policy enquiries and servicing',
    'Claims intake, status updates and settlements',
    'Renewal and lapse-prevention outreach',
    'AI-assisted advisory and outbound calling',
    'Document collection',
  ],
  side: {
    label: 'Proof',
    content: (
      <ul className="list-disc pl-5">
        <li>Over 10K claims processed per month</li>
        <li>85% of the claims are processed within 48 hours</li>
      </ul>
    ),
  },
  primaryAction: {
    label: 'Book a discovery call',
    href: '/contact/book-a-call',
  },
  secondaryAction: {
    label: 'Request a proposal',
    href: '/contact/request-a-proposal',
  },
};

export default function InsuranceIndustryPage() {
  return <IndustryVerticalTemplate config={insuranceConfig} />;
}
