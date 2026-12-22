import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import {
  PageHero,
  SectionHead,
  CheckList,
  Todo,
  Button,
  CtaBand,
  CertBadges,
  QuickJumpNav,
} from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata: Metadata = {
  title: "About Servicechai | CX Management from Bangladesh",
  description:
    "Servicechai runs customer experience, BPM and GCC operations from Dhaka and Chattogram, led by a team with 140+ years of experience.",
};

const STATS = [
  { value: "500+", label: "professionals" },
  { value: "30,000", label: "sq ft" },
  { value: "~15%", label: "attrition" },
  { value: "140+", label: "years of leadership experience" },
];

const COMPANY_VALUES = [
  {
    title: "Respect",
    description: "We value every individual and foster inclusive collaboration.",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m11 17 2 2a1 1 0 1 0 3-3" />
        <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
        <path d="m21 3 1 11h-2" />
        <path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" />
        <path d="M3 4h8" />
      </svg>
    ),
  },
  {
    title: "Accountability",
    description: "We take responsibility for our actions and commitments.",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect width="14" height="18" x="5" y="3" rx="2" />
        <path d="m9 9 1.5 1.5L13 8" />
        <path d="m9 14 1.5 1.5L13 13" />
        <path d="M15 9h1" />
        <path d="M15 14h1" />
      </svg>
    ),
  },
  {
    title: "Integrity",
    description: "We act with honesty, transparency, and ethics-always.",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
      </svg>
    ),
  },
  {
    title: "Innovation",
    description: "We embrace change and continuously look for better solutions.",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
        <path d="M9 18h6" />
        <path d="M10 22h4" />
      </svg>
    ),
  },
  {
    title: "Excellence",
    description: "We strive for the highest standards in everything we do.",
    icon: (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
];

interface Leader {
  initials: string;
  name: string;
  role: string;
  bio: string;
  image?: string;
  linkedin?: string;
}

function LinkedInIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19ZM8.34 17V10.67H6.23V17H8.34ZM7.29 9.8C8.02 9.8 8.48 9.32 8.48 8.71C8.47 8.09 8.02 7.62 7.3 7.62C6.58 7.62 6.11 8.09 6.11 8.71C6.11 9.32 6.57 9.8 7.28 9.8H7.29ZM17.77 17V13.38C17.77 11.44 16.73 10.54 15.35 10.54C14.23 10.54 13.73 11.15 13.45 11.58V11.6H13.44L13.45 11.58V10.67H11.34C11.37 11.27 11.34 17 11.34 17H13.45V13.46C13.45 13.27 13.46 13.09 13.52 12.95C13.67 12.58 14.01 12.19 14.59 12.19C15.35 12.19 15.66 12.77 15.66 13.62V17H17.77Z" />
    </svg>
  );
}

const LEADERS_EXEC: Leader[] = [
  {
    initials: "DG",
    name: "Dipto",
    role: "Chief Executive Officer",
    bio: "20+ years in global BPM with iSON Xperiences, Reliance Jio, Startek and Genex Infosys.",
    image: "/assets/img/team/Dipto Ghosal.jpg",
    linkedin: "https://bd.linkedin.com/in/dipto-ghosal",
  },
  {
    initials: "RH",
    name: "Rafel",
    role: "VP, Business Support",
    bio: "25+ years in CX, building and running large regional and international contact centres. Formerly Genex, Banglalink, Airtel and Grameenphone.",
    image: "/assets/img/team/Rafel Hossain.jpg",
    linkedin: "https://www.linkedin.com/in/rafel/",
  },
  {
    initials: "SI",
    name: "Sydul",
    role: "VP - Strategy, Chief of Staff ",
    bio: "25+ years in CX strategy, workforce management, data analytics and business support. Formerly Genex, Robi and Kallol Group of Industries.",
    image: "/assets/img/team/Sydul Islam.jpg",
    linkedin: "https://www.linkedin.com/in/sydul-islam-b806a355",
  },

];

const LEADERS_DELIVERY: Leader[] = [

  {
    initials: "IS",
    name: "Imran",
    role: "General Manager, IT",
    bio: "16+ years in IT infrastructure, network security, DC operations and digital transformation. Formerly Qubee, Samsung C&T, Bashundhara Group and Genex Infosys.",
    image: "/assets/img/team/Md. Imran Shahriar.jpg",
    linkedin: "https://www.linkedin.com/in/imran-shahriar-025bb064",
  },
  {
    initials: "SP",
    name: "Shah Paran",
    role: "Head, Service Delivery",
    bio: "15+ years in CX, building and running large regional and international contact centres. Formerly Genex, Digicon and Airtel.",
    image: "/assets/img/team/Shah Paran.jpg",
    linkedin: "https://www.linkedin.com/in/md-shah-paran-4a4162ba",
  },
  {
    initials: "TH",
    name: "Tapas",
    role: "Head, Learning & Development",
    bio: "20+ years across customer experience, operations and capability development. Formerly DHL Express, Banglalink, Citycell and Grameen Health-Tech.",
    image: "/assets/img/team/Tapas Howlader.jpg",
    linkedin: "https://www.linkedin.com/in/tapas-howlader-71032b266/",
  },
  {
    initials: "RR",
    name: "Raihana",
    role: "Senior Manager, People & Culture",
    bio: "12+ years in workplace culture, engagement and talent development — the work behind our low attrition. Formerly Genex, Riseup Labs and SSL.",
    image: "/assets/img/team/Raihana Rafiq.jpg",
    linkedin: "https://www.linkedin.com/in/raihana-rafiq-29b57084",
  },
  {
    initials: "DC",
    name: "Darshan",
    role: "Site Head, Service Delivery - Chattogram",
    bio: "11+ years in CX, service delivery and business transitions, with workforce planning and QA. Formerly Genex Infosys.",
    image: "/assets/img/team/Darshan.jpg",
    linkedin: "https://www.linkedin.com/in/darshan-raj-chowdhury"
  },

];

const OP_GOV = [
  "Structured onboarding and talent management",
  "Integrated learning with toll-gate certification",
  "Employee life-cycle and career growth plans",
  "Capacity, floor, handling-time and adherence management",
];

const QA_ITEMS = [
  "Weekly one-to-one coaching against defined standards",
  "100% feedback on audited transactions",
  "Cross-functional and client calibration",
  "Coaching logs and improvement trackers",
];

const SEC_ITEMS = [
  "Global-standard security policy and enterprise controls",
  "Biometric access and 24/7 surveillance",
  "Physical and logical server and network separation",
  "No external devices or plug-ins on the floor",
];

const CONTRACT_COMMITMENTS = [
  "A dedicated, physically segregated facility",
  "Client-approved background verification",
  "Role-based access with named-user audit trails",
  "Data handling and retention to your specification",
  "Your right to audit, announced or unannounced",
];

const ABOUT_SECTIONS = [
  { id: "story", name: "Our story" },
  { id: "leadership", name: "Leadership" },
  { id: "governance", name: "Governance & quality" },
  { id: "delivery-centres", name: "Delivery centres" },
  { id: "sustainability", name: "Sustainability" },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        crumbs={[{ label: "Home", href: "/" }, { label: "About" }]}
        eyebrow="About Servicechai"
        title="Experience, reimagined"
        intro="Servicechai is a customer experience management company. We run customer care, agentic AI and back-office operations for brands in Bangladesh and abroad, from two delivery centres in Dhaka and Chattogram."
        stats={STATS}
      />

      <QuickJumpNav
        label="Jump to section:"
        ariaLabel="About section navigation"
        items={ABOUT_SECTIONS}
      />

      {/* Story Section */}
      <section id="story" className="section section-white scroll-mt-[135px]">
        <div className="container">
          <div className="split" style={{ alignItems: "start" }}>
            <SectionHead eyebrow="Our story" title="Built by operators" single />
            <div className="stack">
              <p className="lede">
                Founded in 2018, Servicechai now has 500+ people operating from
                30,000+ sq ft of delivery centres in Dhaka and Chattogram. We
                serve telecom operators, financial institutions, MFS providers,
                NGOs, technology platforms, agri-tech, ed-tech and more. Our
                leadership team has built and run large contact centres in
                Bangladesh and abroad.
              </p>
              <p className="lede">
                <strong style={{ color: "var(--ink-strong)" }}>
                  Where brands lead, we power.
                </strong>{" "}
                We work behind the brands our clients built and protect the
                experience their customers expect by upholding our values of:
              </p>

              <ul
                className="stack mt-6"
                style={{ gap: "20px", listStyle: "none", padding: 0 }}
              >
                {COMPANY_VALUES.map((val) => (
                  <li key={val.title} className="flex items-start gap-4">
                    <div className="icon-tile shrink-0" aria-hidden="true">
                      {val.icon}
                    </div>
                    <div>
                      <h3
                        className="h3"
                        style={{
                          fontSize: "20px",
                          marginBottom: "4px",
                          color: "var(--ink-strong)",
                        }}
                      >
                        {val.title}
                      </h3>
                      <p style={{ margin: 0 }}>{val.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Leadership Section */}
      <section id="leadership" className="section section-ground scroll-mt-[135px]">
        <div className="container ">
          <SectionHead
            eyebrow="Leadership"
            title="Smart Enough to Automate. Human Enough to Care."
            lede="500+ people. Digitally sharp. Operationally tight. Powered by learning, empathy and judgement, so the human behind the tech always shines through."
            single
            className="leadership-intro"
          />

          <h3 className="h3 leaders-heading" style={{ fontSize: "20px" }}>
            Executive Committee
          </h3>
          <div className="leaders-row mb-12">
            {LEADERS_EXEC.map((l) => (
              <article key={l.name} className="card person">
                {l.image ? (
                  <div className="person-photo">
                    <Image
                      src={l.image}
                      alt={l.name}
                      width={400}
                      height={400}
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
                      className="person-photo-img"
                    />
                  </div>
                ) : (
                  <div className="person-photo person-photo-placeholder" aria-hidden="true">
                    {l.initials}
                  </div>
                )}

                <h3>{l.name}</h3>
                <p className="role">{l.role}</p>
                {l.linkedin && (
                  <a
                    href={l.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${l.name} on LinkedIn`}
                    className="person-linkedin"
                  >
                    <LinkedInIcon />
                  </a>
                )}
              </article>
            ))}
          </div>

          <h3
            className="h3 leaders-heading mt-40"
            style={{ fontSize: "20px" }}
          >
            Delivery Leadership
          </h3>
          <div className="leaders-row">
            {LEADERS_DELIVERY.map((l) => (
              <article key={l.name} className="card person">
                {l.image ? (
                  <div className="person-photo">
                    <Image
                      src={l.image}
                      alt={l.name}
                      width={400}
                      height={400}
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
                      className="person-photo-img"
                    />
                  </div>
                ) : (
                  <div className="person-photo person-photo-placeholder" aria-hidden="true">
                    {l.initials}
                  </div>
                )}
                <h3>{l.name}</h3>
                <p className="role">{l.role}</p>
                {l.linkedin && (
                  <a
                    href={l.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${l.name} on LinkedIn`}
                    className="person-linkedin"
                  >
                    <LinkedInIcon />
                  </a>
                )}
              </article>
            ))}
          </div>
        </div>
      </section >

      {/* Governance & Quality Section */}
      < section id="governance" className="section section-white scroll-mt-[135px]" >
        <div className="container">
          <SectionHead
            eyebrow="Governance, quality and security"
            title="Built to be audited"
            lede="The standing operating system behind every account we run."
          />

          <CertBadges />

          <div className="grid grid-3 mt-24">
            <div className="card">
              <div className="icon-tile">
                <Icon name="cog" size={28} />
              </div>
              <h3>Operational governance</h3>
              <CheckList items={OP_GOV} />
            </div>

            <div className="card">
              <div className="icon-tile">
                <Icon name="award" size={28} />
              </div>
              <h3>Quality assurance</h3>
              <CheckList items={QA_ITEMS} />
            </div>

            <div className="card">
              <div className="icon-tile">
                <Icon name="lock" size={28} />
              </div>
              <h3>Information security</h3>
              <CheckList items={SEC_ITEMS} />
            </div>
          </div>

          <div className="card card-petrol mt-24">
            <h3 style={{ fontSize: "20px" }}>
              Commitments we write into your contract
            </h3>
            <CheckList items={CONTRACT_COMMITMENTS} />
          </div>
        </div>
      </section >

      {/* Delivery Centres Section */}
      < section
        id="delivery-centres"
        className="section section-ground scroll-mt-[135px]"
      >
        <div className="container">
          <SectionHead
            eyebrow="Delivery centres"
            title="Two cities. One standard."
            lede="30,000 sq ft of delivery space across two geo-redundant centres. Either site can carry the other’s volume, and fitted-out seats are held ready so new programmes launch without a build-out."
          />

          <div className="grid grid-2">
            <article className="centre-card">
              <div className="photo-ph">
                Photo: Dhaka delivery floor
                <br />
                (replace with a real image)
              </div>
              <div className="centre-body">
                <h3>Dhaka Service Delivery Centre</h3>
                <address className="address">
                  <Icon name="pin" size={18} strokeWidth={2} />
                  <span>Level 3, 277 Tejgaon Industrial Area, Dhaka</span>
                </address>
              </div>
            </article>

            <article className="centre-card">
              <div className="photo-ph">
                Photo: Chattogram delivery floor
                <br />
                (replace with a real image)
              </div>
              <div className="centre-body">
                <h3>Chattogram Service Delivery Centre</h3>
                <address className="address">
                  <Icon name="pin" size={18} strokeWidth={2} />
                  <span>Levels 15 &amp; 16, SF Tower, 2 Agrabad C/A, Chattogram</span>
                </address>
              </div>
            </article>
          </div>
        </div>
      </section >

      {/* Sustainability Section */}
      < section
        id="sustainability"
        className="section section-white scroll-mt-[135px]"
      >
        <div className="container">
          <div className="split" style={{ alignItems: "start" }}>
            <SectionHead
              eyebrow="Sustainability"
              title="Growing responsibly"
              single
            />
            <div className="stack">
              <p className="lede">
                <strong
                  style={{
                    color: "var(--ink-strong)",
                    display: "block",
                    marginBottom: "4px",
                  }}
                >
                  Committed to science-based climate action
                </strong>
                Servicechai has set a greenhouse gas reduction target approved by
                the Science Based Targets initiative (SBTi). That makes us one of
                the few customer experience companies in Bangladesh with a
                validated science-based target.
              </p>
              <p className="lede">
                <strong
                  style={{
                    color: "var(--ink-strong)",
                    display: "block",
                    marginBottom: "4px",
                  }}
                >
                  Our commitment
                </strong>
                Servicechai commits to reduce absolute Scope 1 and Scope 2 GHG
                emissions 45% by 2030.
              </p>
              <p className="lede">
                <strong
                  style={{
                    color: "var(--ink-strong)",
                    display: "block",
                    marginBottom: "4px",
                  }}
                >
                  Why it matters to our clients
                </strong>
                When you outsource to Servicechai, your CX operations run on a
                partner with a credible, verified decarbonisation plan.
              </p>

            </div>
          </div>
        </div>
      </section >

      {/* Final CTA */}
      < CtaBand
        title="See how we work"
        text="Visit the floor, meet the team and audit the controls — or start with a call."
        buttons={
          [
            <Button key="visit" href="/contact/site-visit" variant="mint" arrow>
              Book a site visit
            </Button>,
            <Button key="call" href="/contact/book-a-call" variant="ghost">
              Book a discovery call
            </Button>,
          ]}
      />
    </>
  );
}