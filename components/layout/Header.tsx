"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";

interface NavSubItem {
  title: string;
  desc: string;
  href: string;
}

const SOLUTIONS: NavSubItem[] = [
  {
    title: "Omnichannel CX management",
    desc: "Voice, chat, email, social and messaging, run by one team.",
    href: "/solutions#omnichannel-cx",
  },
  {
    title: "Agentic AI voice & chat",
    desc: "AI agents in 75+ languages, with warm hand-off to a human.",
    href: "/solutions#agentic-ai",
  },
  {
    title: "Back office & BPM",
    desc: "KYC, provisioning, moderation, finance and HR operations.",
    href: "/solutions#back-office-bpm",
  },
  {
    title: "Global capability centres",
    desc: "Your own strategic hub in Bangladesh.",
    href: "/solutions#global-capability-centres",
  },
  {
    title: "CX consulting & analytics",
    desc: "Voice of customer, contact reduction and process redesign.",
    href: "/solutions#cx-consulting-analytics",
  },
];

const INDUSTRIES: NavSubItem[] = [
  {
    title: "Telecom",
    desc: "Care, provisioning, retention and win-back.",
    href: "/industries#telecom",
  },
  {
    title: "Banking & financial services",
    desc: "Account servicing, KYC and collections support.",
    href: "/industries#banking-financial-services",
  },
  {
    title: "Insurance",
    desc: "Policy servicing, claims intake and renewals.",
    href: "/industries#insurance",
  },
  {
    title: "Microfinance",
    desc: "Borrower helplines, KYC and repayment reminders.",
    href: "/industries#microfinance",
  },
  {
    title: "Agri-tech",
    desc: "Farmer helplines, orders and advisory calling.",
    href: "/industries#agri-tech",
  },
  {
    title: "Ed-tech",
    desc: "Learner onboarding, support and enrolment.",
    href: "/industries#ed-tech",
  },
  {
    title: "E-commerce",
    desc: "Order support, returns and seller operations.",
    href: "/industries#e-commerce",
  },
];

const ABOUT_ITEMS: NavSubItem[] = [
  {
    title: "Our story",
    desc: "Who we are and how we work.",
    href: "/about#story",
  },
  {
    title: "Leadership",
    desc: "140+ years of combined operating experience.",
    href: "/about#leadership",
  },
  {
    title: "Governance & security",
    desc: "How we keep quality and data under control.",
    href: "/about#governance",
  },
  {
    title: "Delivery centres",
    desc: "Dhaka and Chattogram, geo-redundant.",
    href: "/about#delivery-centres",
  },
  {
    title: "Sustainability",
    desc: "Our SBTi-approved climate commitment.",
    href: "/about#sustainability",
  },
];

export function Header() {
  const pathname = usePathname();
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setIsScrolled(window.scrollY > 8);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Prevent browser from automatically restoring mismatched scroll offsets on SPA navigations
  useEffect(() => {
    if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  // Close menus on route change
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setActiveMenu(null);
    setMobileOpen(false);
  }

  // Ensure redirecting/navigating to a main page starts at the very top (0, 0) without downward animation
  useEffect(() => {
    if (typeof window !== "undefined" && !window.location.hash) {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      const timer = requestAnimationFrame(() => {
        document.documentElement.style.scrollBehavior = "";
      });
      return () => cancelAnimationFrame(timer);
    }
  }, [pathname]);

  // Keyboard accessibility (Escape key closes open menus)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Click outside listener - only attached when a menu or mobile nav is open
  useEffect(() => {
    if (!activeMenu && !mobileOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [activeMenu, mobileOpen]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.classList.add("menu-open");
    } else {
      document.body.classList.remove("menu-open");
    }
    return () => {
      document.body.classList.remove("menu-open");
    };
  }, [mobileOpen]);

  const handleMouseEnter = (menuName: string) => {
    if (window.innerWidth > 1024) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setActiveMenu(menuName);
    }
  };

  const handleMouseLeave = () => {
    if (window.innerWidth > 1024) {
      timeoutRef.current = setTimeout(() => {
        setActiveMenu(null);
      }, 180);
    }
  };

  const toggleDropdown = (menuName: string) => {
    setActiveMenu(activeMenu === menuName ? null : menuName);
  };

  const handleNavClick = (href: string) => {
    setActiveMenu(null);
    setMobileOpen(false);
    if (href.includes("#")) {
      const [targetPath, hash] = href.split("#");
      if (pathname === targetPath || (targetPath === "" && hash)) {
        setTimeout(() => {
          const el = document.getElementById(hash);
          if (el) {
            el.scrollIntoView({ behavior: "smooth" });
          }
        }, 50);
      }
    } else {
      if (typeof window !== "undefined") {
        document.documentElement.style.scrollBehavior = "auto";
        window.scrollTo(0, 0);
        requestAnimationFrame(() => {
          document.documentElement.style.scrollBehavior = "";
        });
      }
    }
  };

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header
        ref={headerRef}
        className={`site-header ${isScrolled ? "is-scrolled" : ""}`}
      >
        <div className="container header-inner">
          {/* Brand Logo */}
          <Link href="/" scroll={false} className="brand" aria-label="Servicechai home" onClick={() => handleNavClick("/")}>
            <Image
              src="/assets/img/sc logo.svg"
              alt="Servicechai — experience reimagined"
              width={50}
              height={50}
              priority
            />
          </Link>

          {/* Desktop Navigation */}
          <nav className="main-nav" id="main-nav" aria-label="Main">
            <ul>
              {/* Solutions Dropdown */}
              <li
                className="nav-item"
                onMouseEnter={() => handleMouseEnter("solutions")}
                onMouseLeave={handleMouseLeave}
              >
                <Link
                  href="/solutions"
                  scroll={false}
                  aria-expanded={activeMenu === "solutions"}
                  aria-controls="menu-solutions"
                  aria-current={pathname === "/solutions" ? "page" : undefined}
                  onClick={() => handleNavClick("/solutions")}
                  className="nav-trigger"
                >
                  Our Offerings
                  <span
                    className="nav-chevron-btn"
                    onClick={(e) => {
                      if (typeof window !== "undefined" && window.innerWidth <= 1024) {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleDropdown("solutions");
                      }
                    }}
                  >
                    <Icon name="chevron" size={14} strokeWidth={2} />
                  </span>
                </Link>

                <div
                  id="menu-solutions"
                  className={`mega ${activeMenu === "solutions" ? "is-open" : ""}`}
                >
                  <ul className="mega-list">
                    {SOLUTIONS.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href} onClick={() => handleNavClick(item.href)}>
                          <strong>{item.title}</strong>
                          <span>{item.desc}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <div className="mega-side">
                    <strong>New to offshore CX?</strong>
                    <p>Start with one queue and ninety days.</p>
                    <Link href="/why-bangladesh#transition" onClick={() => handleNavClick("/why-bangladesh#transition")}>
                      See how a pilot works →
                    </Link>
                  </div>

                  <div className="mega-foot">
                    <Link className="link-arrow" href="/solutions" scroll={false} onClick={() => handleNavClick("/solutions")}>
                      All Offerings
                      <Icon name="arrow" size={16} strokeWidth={2} />
                    </Link>
                  </div>
                </div>
              </li>

              {/* Industries Dropdown */}
              <li
                className="nav-item"
                onMouseEnter={() => handleMouseEnter("industries")}
                onMouseLeave={handleMouseLeave}
              >
                <Link
                  href="/industries"
                  scroll={false}
                  aria-expanded={activeMenu === "industries"}
                  aria-controls="menu-industries"
                  aria-current={pathname === "/industries" ? "page" : undefined}
                  onClick={() => handleNavClick("/industries")}
                  className="nav-trigger"
                >
                  Industries
                  <span
                    className="nav-chevron-btn"
                    onClick={(e) => {
                      if (typeof window !== "undefined" && window.innerWidth <= 1024) {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleDropdown("industries");
                      }
                    }}
                  >
                    <Icon name="chevron" size={14} strokeWidth={2} />
                  </span>
                </Link>

                <div
                  id="menu-industries"
                  className={`mega mega-single ${activeMenu === "industries" ? "is-open" : ""
                    }`}
                >
                  <ul className="mega-list two-col">
                    {INDUSTRIES.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href} onClick={() => handleNavClick(item.href)}>
                          <strong>{item.title}</strong>
                          <span>{item.desc}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>

                  <div className="mega-foot">
                    <Link className="link-arrow" href="/contact" scroll={false} onClick={() => handleNavClick("/contact")}>
                      Don’t see your industry? Talk to us
                      <Icon name="arrow" size={16} strokeWidth={2} />
                    </Link>
                  </div>
                </div>
              </li>

              {/* Direct links */}
              <li>
                <Link
                  href="/why-bangladesh"
                  scroll={false}
                  className="nav-link"
                  aria-current={pathname === "/why-bangladesh" ? "page" : undefined}
                  onClick={() => handleNavClick("/why-bangladesh")}
                >
                  Why Bangladesh
                </Link>
              </li>

              <li>
                <Link
                  href="/solutions/agentic-ai"
                  scroll={false}
                  className="nav-link"
                  aria-current={pathname === "/solutions/agentic-ai" ? "page" : undefined}
                  onClick={() => handleNavClick("/solutions/agentic-ai")}
                >
                  Agentic AI
                </Link>
              </li>

              {/* About Dropdown */}
              <li
                className="nav-item"
                onMouseEnter={() => handleMouseEnter("about")}
                onMouseLeave={handleMouseLeave}
              >
                <Link
                  href="/about"
                  scroll={false}
                  aria-expanded={activeMenu === "about"}
                  aria-controls="menu-about"
                  aria-current={pathname === "/about" ? "page" : undefined}
                  onClick={() => handleNavClick("/about")}
                  className="nav-trigger"
                >
                  About
                  <span
                    className="nav-chevron-btn"
                    onClick={(e) => {
                      if (typeof window !== "undefined" && window.innerWidth <= 1024) {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleDropdown("about");
                      }
                    }}
                  >
                    <Icon name="chevron" size={14} strokeWidth={2} />
                  </span>
                </Link>

                <div
                  id="menu-about"
                  className={`mega mega-narrow ${activeMenu === "about" ? "is-open" : ""
                    }`}
                >
                  <ul className="mega-list">
                    {ABOUT_ITEMS.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href} onClick={() => handleNavClick(item.href)}>
                          <strong>{item.title}</strong>
                          <span>{item.desc}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>

              <li>
                <Link
                  href="/careers"
                  scroll={false}
                  className="nav-link"
                  aria-current={pathname === "/careers" ? "page" : undefined}
                  onClick={() => handleNavClick("/careers")}
                >
                  Careers
                </Link>
              </li>

              <li className="mobile-only">
                <Link
                  href="/investors"
                  scroll={false}
                  className="nav-link"
                  aria-current={pathname === "/investors" ? "page" : undefined}
                  onClick={() => handleNavClick("/investors")}
                >
                  Investors
                </Link>
              </li>

              <li className="mobile-only mobile-cta">
                <Link className="btn btn-mint" href="/contact/book-a-call" scroll={false} onClick={() => handleNavClick("/contact/book-a-call")}>
                  Book a call
                </Link>
              </li>
            </ul>
          </nav>

          {/* Header Action Buttons */}
          <div className="header-actions">
            <Link
              href="/investors"
              scroll={false}
              className="nav-link"
              aria-current={pathname === "/investors" ? "page" : undefined}
              onClick={() => handleNavClick("/investors")}
            >
              Investors
            </Link>

            <Link className="btn btn-mint btn-sm" href="/contact/book-a-call" scroll={false} onClick={() => handleNavClick("/contact/book-a-call")}>
              Book a call
            </Link>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              className="menu-toggle"
              aria-expanded={mobileOpen}
              aria-controls="main-nav"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              <Icon name="menu" className="icon-open" size={22} strokeWidth={2} />
              <Icon name="close" className="icon-close" size={22} strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
