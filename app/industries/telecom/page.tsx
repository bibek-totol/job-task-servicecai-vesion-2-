import { buildPageMetadata } from "@/lib/seo";
import type { Metadata } from 'next';
import { IndustryVerticalTemplate, type IndustryConfig } from '@/components/sections/IndustryVerticalTemplate';

export const metadata: Metadata = buildPageMetadata({
  path: "/industries/telecom",
  title: "Telecom Customer Experience Outsourcing | Servicechai",
  description:
    "Inbound care, provisioning, billing support, retention and outbound campaigns for telecom operators, delivered 24×7 from Bangladesh.",
});

const telecomProofStats = [
  {
    value: '4 hrs → 3 min',
    label: 'public response time on social media',
  },
  {
    value: '61% → 95%',
    label: 'accuracy of escalations',
  },
  {
    value: '99.7%',
    label: 'service level',
  },
];

const telecomConfig: IndustryConfig = {
  slug: 'telecom',
  name: 'Telecom',
  h1: 'Customer care that keeps subscribers',
  intro:
    'Telecom customers call about bills, activations and outages — at volume, and often all at once. We run care, provisioning and retention for operators, and scale the floor when your campaigns do.',
  audience: 'telecom operators',
  run: [
    'Inbound care and complaint close-looping',
    'Provisioning, activation and billing support',
    'Retention, upsell and win-back',
    'Predictive-dialler outbound campaigns',
    'Social media care',
  ],
  side: {
    label: 'Proof',
    content: (
      <ul className="proof-stats">
        {telecomProofStats.map((stat) => (
          <li key={stat.label}>
            <span className="proof-stat-value">{stat.value}</span>
            <span className="proof-stat-label">{stat.label}</span>
          </li>
        ))}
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

export default function TelecomIndustryPage() {
  return <IndustryVerticalTemplate config={telecomConfig} />;
}
