import React from "react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import Link from "next/link";
import { PageHero, Todo } from "@/components/ui";

export const metadata: Metadata = buildPageMetadata({
  path: "/privacy-policy",
  title: "Privacy Policy | Servicechai",
  description:
    "How Service chai BD Limited collects, uses, stores and protects personal information through servicechai.com.",
});

const POLICY_SECTIONS = [
  { id: "who-we-are", num: "1", title: "Who we are and what this policy covers" },
  { id: "what-we-collect", num: "2", title: "What we collect" },
  { id: "why-we-use-it", num: "3", title: "Why we use it" },
  { id: "storage-and-security", num: "4", title: "Where we store it and how we protect it" },
  { id: "who-we-share-with", num: "5", title: "Who we share it with" },
  { id: "retention", num: "6", title: "How long we keep it" },
  { id: "your-rights", num: "7", title: "Your rights and deletion requests" },
  { id: "cookies", num: "8", title: "Cookies" },
  { id: "children", num: "9", title: "Children" },
  { id: "other-websites", num: "10", title: "Other websites" },
  { id: "changes", num: "11", title: "Changes to this policy" },
  { id: "contact-us", num: "12", title: "Contact us" },
];

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageHero
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Privacy policy" },
        ]}
        title="Privacy policy"
        intro="How Service chai BD Limited  collects, uses, stores and protects personal information through servicechai.com."
      />

      <section className="section section-white">
        <div className="container">
          <div className="legal-layout">
            {/* Table of Contents */}
            <aside className="legal-toc" aria-label="Privacy policy sections">
              <p className="legal-toc-title">Contents</p>
              <ol>
                {POLICY_SECTIONS.map((sec) => (
                  <li key={sec.id}>
                    <a href={`#${sec.id}`}>
                      <span className="legal-toc-num">{sec.num}.</span>
                      <span>{sec.title}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </aside>

            {/* Policy Body */}
            <article className="legal-content">
              <div className="legal-meta-bar">
                <span>
                  <strong>Effective date:</strong> December 21, 2026
                </span>

              </div>

              {/* Section 1 */}
              <section id="who-we-are" className="legal-section">
                <h2>
                  <span className="legal-section-num">1.</span>
                  <span>Who we are and what this policy covers</span>
                </h2>
                <p>
                  This policy explains how Service Chai BD Limited (“Servicechai”, “we”,
                  “us”) collects and uses personal information through servicechai.com. We
                  decide how this information is used, so we are responsible for it under
                  the law.
                </p>

                <h3>Our details</h3>
                <ul className="legal-list">
                  <li>
                    Registered address: TA 131, Wakil Tower, Gulshan Badda Link Road,
                    Gulshan, Dhaka, Bangladesh
                  </li>
                  <li>
                    Phone: <a href="tel:+8809606557799">+880 9606 557799</a>
                  </li>
                  <li>
                    Privacy contact:{" "}
                    <a href="mailto:connect@servicechai.com">connect@servicechai.com</a>
                  </li>
                </ul>

                <p>
                  <strong>What this policy covers.</strong> It covers information you give
                  us through this website, including the Book a Call, Request for Proposal
                  and Apply for a Job forms. It also covers basic technical information
                  collected when you visit the site.
                </p>
                <p>
                  <strong>What it does not cover.</strong> When we run contact centre or
                  other services for our clients, we handle their customers’ information
                  on their instructions. That work is governed by our contracts with those
                  clients, not by this policy.
                </p>
              </section>

              {/* Section 2 */}
              <section id="what-we-collect" className="legal-section">
                <h2>
                  <span className="legal-section-num">2.</span>
                  <span>What we collect</span>
                </h2>
                <p>
                  We collect only what you type into our forms, the files you upload, and
                  basic technical data from your visit.
                </p>

                <div className="table-wrap legal-table">
                  <table>
                    <caption className="visually-hidden">
                      Sources of personal information and what we collect
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Source</th>
                        <th scope="col">What we collect</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Book a Call form</td>
                        <td>
                          Name, work email, phone number, company, job title, country,
                          preferred date and time, your message
                        </td>
                      </tr>
                      <tr>
                        <td>Request for Proposal form</td>
                        <td>
                          Name, work email, phone number, company, job title, country,
                          services you are interested in, project details, any files you
                          attach
                        </td>
                      </tr>
                      <tr>
                        <td>Apply for a Job form</td>
                        <td>
                          Name, email, phone number, location, role applied for, CV or
                          résumé, cover letter, LinkedIn profile link, and anything else
                          in the documents you upload (such as education and work history)
                        </td>
                      </tr>
                      <tr>
                        <td>Emails and calls that follow</td>
                        <td>What you tell us when we follow up on your request</td>
                      </tr>
                      <tr>
                        <td>Your visit to the site</td>
                        <td>
                          IP address, browser and device type, pages visited, time spent,
                          the site that referred you (see{" "}
                          <a href="#cookies">section 8</a>)
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="legal-callout">
                  <p>
                    <strong>Please keep your CV to what we need.</strong> We do not need
                    your national ID or passport number, photo, date of birth, religion,
                    marital status, health information or bank details at the application
                    stage. Please leave these out. If you include them, we will handle
                    them under this policy and delete them on the same schedule as the
                    rest of your application.
                  </p>
                </div>
              </section>

              {/* Section 3 */}
              <section id="why-we-use-it" className="legal-section">
                <h2>
                  <span className="legal-section-num">3.</span>
                  <span>Why we use it</span>
                </h2>
                <p>
                  We use your information only to deal with the request you made, to run
                  the website safely, and to meet our legal duties. We do not sell your
                  information, and we do not send you marketing emails unless you have
                  opted in.
                </p>

                <div className="table-wrap legal-table">
                  <table>
                    <caption className="visually-hidden">
                      Purposes and legal bases for using personal information
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Purpose</th>
                        <th scope="col">Information used</th>
                        <th scope="col">
                          Legal basis
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Arrange and hold the call you booked</td>
                        <td>Book a Call details</td>
                        <td>Your consent, given when you submit the form</td>
                      </tr>
                      <tr>
                        <td>Prepare and discuss a proposal</td>
                        <td>Request for Proposal details and files</td>
                        <td>Your consent; steps you asked for before a contract</td>
                      </tr>
                      <tr>
                        <td>
                          Assess your job application, contact you about interviews and
                          keep a record of the hiring decision
                        </td>
                        <td>Application details and CV</td>
                        <td>Your consent; steps before an employment contract</td>
                      </tr>
                      <tr>
                        <td>Keep your CV for future roles (talent pool)</td>
                        <td>Application details and CV</td>
                        <td>
                          Your separate consent, only if you tick the talent pool box
                        </td>
                      </tr>
                      <tr>
                        <td>Keep the site working, secure and easy to use</td>
                        <td>Technical data</td>
                        <td>Our legitimate interest in a secure, working website</td>
                      </tr>
                      <tr>
                        <td>Meet legal duties and handle disputes</td>
                        <td>Any of the above, as needed</td>
                        <td>Legal obligation</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p>
                  <strong>Decisions about you.</strong> People at Servicechai review every
                  application. We do not make hiring decisions by automated means alone.{" "}

                </p>
                <p>
                  <strong>Withdrawing consent.</strong> You can withdraw your consent at
                  any time by contacting us (<a href="#your-rights">section 7</a>). This
                  does not affect anything we did before you withdrew it.
                </p>
              </section>

              {/* Section 4 */}
              <section id="storage-and-security" className="legal-section">
                <h2>
                  <span className="legal-section-num">4.</span>
                  <span>Where we store it and how we protect it</span>
                </h2>
                <p>
                  Form submissions are stored in our business systems, with access limited
                  to the staff who need them.{" "}

                </p>

                <ul className="legal-list">
                  <li>
                    <strong>Website hosting:</strong> Virtual Private Server in Asia Pacific.
                  </li>
                  <li>
                    <strong>Form submissions:</strong> Sent from the website to our  business email and storage, held in Asia Pacific.
                  </li>
                  <li>
                    <strong>CVs and applications:</strong> Kept in{" "}
                    HR folder, accessible only to our HR team and the managers hiring for that role.
                  </li>
                  <li>
                    <strong>Enquiries and proposals:</strong> Kept in our CRM open only to
                    our business development and leadership teams.
                  </li>
                </ul>

                <p>
                  <strong>How we protect it.</strong> We use encrypted connections (HTTPS)
                  on the website. Access to our systems needs multi-factor sign-in and is
                  granted by role. We review who has access and remove it when staff
                  change roles or leave. No system is completely secure, but we will act
                  promptly and notify you and the authorities where the law requires if a
                  breach affects your information.
                </p>
              </section>

              {/* Section 5 */}
              <section id="who-we-share-with" className="legal-section">
                <h2>
                  <span className="legal-section-num">5.</span>
                  <span>Who we share it with</span>
                </h2>
                <p>
                  We share your information only where it is needed for the purposes in{" "}
                  <a href="#why-we-use-it">section 3</a>:
                </p>

                <ul className="legal-list">
                  <li>
                    <strong>Service providers</strong> that host our website, run our
                    email and storage, handle form submissions or measure site use. They
                    act on our instructions under contract and may not use your
                    information for their own purposes.
                  </li>
                  <li>
                    <strong>Partner companies</strong> we work with on a proposal, only
                    where your request needs their input.
                  </li>
                  <li>
                    <strong>Professional advisers</strong> such as lawyers and auditors,
                    where needed.
                  </li>
                  <li>
                    <strong>Authorities</strong>, where the law requires it or to protect
                    our legal rights.
                  </li>
                  <li>
                    <strong>A future investor, buyer or merger partner</strong>, as part
                    of due diligence or a completed transaction, under confidentiality
                    terms.
                  </li>
                </ul>

                <p>
                  <strong>Transfers outside Bangladesh.</strong> Some of our providers may
                  store or process information outside Bangladesh. Where they do, we
                  transfer it only as Bangladeshi law allows and with safeguards such as
                  contractual protections.
                </p>
              </section>

              {/* Section 6 */}
              <section id="retention" className="legal-section">
                <h2>
                  <span className="legal-section-num">6.</span>
                  <span>How long we keep it</span>
                </h2>
                <p>
                  We keep your information only as long as the table below says, then
                  delete it or make it anonymous.{" "}

                </p>

                <div className="table-wrap legal-table">
                  <table>
                    <caption className="visually-hidden">
                      Retention periods for personal information
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Information</th>
                        <th scope="col">How long we keep it</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Book a Call enquiries</td>
                        <td>
                          24 months after our last contact, unless you become
                          a client
                        </td>
                      </tr>
                      <tr>
                        <td>Request for Proposal submissions</td>
                        <td>
                          24 months after our last contact; if we sign a
                          contract, for the contract’s length plus 2 years
                          for legal and tax records
                        </td>
                      </tr>
                      <tr>
                        <td>Job applications that do not lead to a hire</td>
                        <td>
                          12 months after the role is filled
                        </td>
                      </tr>
                      <tr>
                        <td>CVs in the talent pool (with your consent)</td>
                        <td>
                          24 months, or until you withdraw consent, whichever
                          comes first
                        </td>
                      </tr>
                      <tr>
                        <td>Applications that lead to a hire</td>
                        <td>
                          Moved to your employee file and kept under our employee privacy
                          notice
                        </td>
                      </tr>
                      <tr>
                        <td>Website analytics data</td>
                        <td>
                          14 months
                        </td>
                      </tr>
                      <tr>
                        <td>Backup copies</td>
                        <td>
                          Removed from backups within 90 days of the periods
                          above
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p>
                  We may keep information longer only where the law requires it or where
                  it is needed for a legal claim. If so, we keep only what is needed and
                  tell you if you ask.
                </p>
              </section>

              {/* Section 7 */}
              <section id="your-rights" className="legal-section">
                <h2>
                  <span className="legal-section-num">7.</span>
                  <span>Your rights and how to ask us to delete your information</span>
                </h2>
                <p>
                  You can ask us at any time to see, correct or delete the information we
                  hold about you. You can also:
                </p>

                <ul className="legal-list">
                  <li>
                    withdraw your consent, including taking your CV out of our talent
                    pool;
                  </li>
                  <li>ask us to stop or limit using your information;</li>
                  <li>
                    ask for a copy of the information you gave us, in a common electronic
                    format, where the law provides for this;
                  </li>
                  <li>make a complaint (see below).</li>
                </ul>

                <h3>How to make a request</h3>
                <ol className="legal-list-ordered">
                  <li>
                    Email{" "}
                    <a href="mailto:connect@servicechai.com?subject=Privacy%20request">
                      connect@servicechai.com
                    </a>{" "}
                    with the subject line “Privacy request”, or write to us at our
                    registered address.
                  </li>
                  <li>
                    Tell us what you want us to do, and which form you used (for example,
                    the job application for a named role).
                  </li>
                  <li>
                    We may ask you to confirm your identity before we act, so that we do
                    not give your information to someone else.
                  </li>
                  <li>
                    We will reply within 30 days. Requests are free of
                    charge.
                  </li>
                </ol>

                <p>
                  When we delete your information, we delete it from our active systems
                  and it leaves our backups on the schedule in{" "}
                  <a href="#retention">section 6</a>. If we cannot delete something, for
                  example because the law requires us to keep it, we will tell you why.
                </p>
                <p>
                  <strong>Complaints.</strong> If you are unhappy with how we handled
                  your information, please contact us first so we can put it right. You
                  can also complain to the National Data Governance Authority in
                  Bangladesh. If you live in the European Economic Area or the United
                  Kingdom, you can also complain to your local data protection authority.
                </p>
              </section>

              {/* Section 8 */}
              <section id="cookies" className="legal-section">
                <h2>
                  <span className="legal-section-num">8.</span>
                  <span>Cookies</span>
                </h2>
                <p>
                  We use a small number of cookies to make the site work and, with your
                  agreement, to understand how it is used.{" "}

                </p>

                <ul className="legal-list">
                  <li>
                    <strong>Essential cookies</strong> keep the site and its forms working
                    and secure. They cannot be switched off.
                  </li>
                  <li>
                    <strong>Analytics cookies</strong> from{" "}
                    Google Analytics tell us which pages are
                    visited and how people find us. We set them only if you accept them in
                    our cookie banner.
                  </li>
                </ul>


              </section>

              {/* Section 9 */}
              <section id="children" className="legal-section">
                <h2>
                  <span className="legal-section-num">9.</span>
                  <span>Children</span>
                </h2>
                <p>
                  This website is meant for businesses and job seekers aged 18 or over. We
                  do not knowingly collect information from anyone under 18. If you
                  believe a child has sent us information, contact us and we will delete
                  it.
                </p>
              </section>

              {/* Section 10 */}
              <section id="other-websites" className="legal-section">
                <h2>
                  <span className="legal-section-num">10.</span>
                  <span>Other websites</span>
                </h2>
                <p>
                  Our site may link to other websites, such as LinkedIn. Their own privacy
                  policies apply when you visit them.
                </p>
              </section>

              {/* Section 11 */}
              <section id="changes" className="legal-section">
                <h2>
                  <span className="legal-section-num">11.</span>
                  <span>Changes to this policy</span>
                </h2>
                <p>
                  We may update this policy when our website, forms or the law change. We
                  will post the new version here with a new effective date. If a change
                  significantly affects how we use your information, we will make it clear
                  on the site.
                </p>
              </section>

              {/* Section 12 */}
              <section id="contact-us" className="legal-section">
                <h2>
                  <span className="legal-section-num">12.</span>
                  <span>Contact us</span>
                </h2>
                <p>For any question about this policy or your information:</p>

                <div className="legal-contact-card">
                  <h3>Service chai BD Limited</h3>
                  <address>
                    TA 131, Wakil Tower, Gulshan Badda Link Road, Gulshan, Dhaka,
                    Bangladesh
                  </address>
                  <div className="legal-contact-meta">
                    <span>
                      Email:{" "}
                      <a href="mailto:connect@servicechai.com">connect@servicechai.com</a>
                    </span>
                    <span>
                      Phone: <a href="tel:+8809606557799">+880 9606 557799</a>
                    </span>
                    <span>
                      <Link href="/contact">Contact page</Link>
                    </span>
                  </div>
                </div>
              </section>
            </article>
          </div>
        </div>
      </section>
    </>
  );
}
