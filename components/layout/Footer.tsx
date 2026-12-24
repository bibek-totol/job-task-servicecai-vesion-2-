import React from "react";
import Link from "next/link";
import Image from "next/image";

const SOLUTIONS_LINKS = [
  { label: "Omnichannel CX", href: "/solutions/omnichannel-cx" },
  { label: "Agentic AI", href: "/solutions/agentic-ai" },
  { label: "Back office & BPM", href: "/solutions/back-office-bpm" },
  { label: "Global capability centres", href: "/solutions/global-capability-centres" },
  { label: "CX consulting & analytics", href: "/solutions/cx-consulting-analytics" },
];

const INDUSTRIES_LINKS = [
  { label: "Telecom", href: "/industries/telecom" },
  { label: "Banking & financial services", href: "/industries/banking-financial-services" },
  { label: "Insurance", href: "/industries/insurance" },
  { label: "Microfinance", href: "/industries/microfinance" },
  { label: "Agri-tech", href: "/industries/agri-tech" },
  { label: "Ed-tech", href: "/industries/ed-tech" },
  { label: "E-commerce", href: "/industries/e-commerce" },
];

const COMPANY_LINKS = [
  { label: "About us", href: "/about" },
  { label: "Why Bangladesh", href: "/why-bangladesh" },
  { label: "Leadership", href: "/about#leadership" },
  { label: "Insights", href: "/insights" },
  { label: "Careers", href: "/careers" },
  { label: "Investors", href: "/investors" },
  { label: "Contact", href: "/contact" },
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          {/* Brand Col */}
          <div className="footer-brand">
            <Link href="/" aria-label="Servicechai home">
              <Image
                src="/assets/img/logo-wordmark-white.png"
                alt="Servicechai — experience reimagined"
                width={986}
                height={243}
                loading="lazy"
                decoding="async"
              />
            </Link>
            <p>
              Customer experience management, BPM and global capability centres —
              delivered from Bangladesh to the world.
            </p>
          </div>

          {/* Solutions Col */}
          <div className="footer-col">
            <h2>Our Offerings</h2>
            <ul>
              {SOLUTIONS_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Industries Col */}
          <div className="footer-col">
            <h2>Industries</h2>
            <ul>
              {INDUSTRIES_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company Col */}
          <div className="footer-col">
            <h2>Company</h2>
            <ul>
              {COMPANY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Col */}
          <div className="footer-col">
            <h2>Contact</h2>
            <div className="footer-contact">
              <p>
                <strong>Registered office</strong>
                TA-131, Wakil Tower, Gulshan-Badda Link Road, Gulshan, Dhaka
              </p>
              <p>
                <strong>Dhaka delivery centre</strong>
                Level 3, 277 Tejgaon Industrial Area, Dhaka
              </p>
              <p>
                <strong>Chattogram delivery centre</strong>
                Level 15 &amp; 16, SF Tower, 2 Agrabad C/A, Chattogram
              </p>
              <p>
                <a href="mailto:connect@servicechai.com">connect@servicechai.com</a>
                <br />
                <a href="tel:+8809606557799">+880 9606 557799</a>
              </p>
            </div>
          </div>
        </div>

        {/* Footer Bottom */}
        <div className="footer-bottom">
          <p>© 2026 Servicechai. All rights reserved.</p>
          <div className="footer-social" aria-label="Social media">
            <span className="footer-social-label">Follow us on</span>
            <a
              href="https://www.linkedin.com/company/servicechai/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              title="LinkedIn"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
            </a>
            <a
              href="https://www.facebook.com/ServiceChai"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              title="Facebook"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </a>
          </div>
          <ul>
            <li>
              <Link href="/privacy-policy">Privacy policy</Link>
            </li>
          </ul>
        </div>
        <p className="footer-credit">
          Developed by{" "}
          <strong>Servicechai Software Development Team</strong>
        </p>
      </div>
    </footer>
  );
}
