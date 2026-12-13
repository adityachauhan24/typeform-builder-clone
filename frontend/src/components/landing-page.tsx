import Link from "next/link";
import { Icon } from "./icon";
import { AskTyWidget } from "./ask-ty-widget";
import { HomepageProductVideo } from "./homepage-product-video";
import { LandingNavigation } from "./landing-navigation";
import { LandingScrollEffects } from "./landing-scroll-effects";
import {
  LandingCustomerStories,
  type CustomerStory,
} from "./landing-customer-stories";

const products = [
  {
    eyebrow: "ASK",
    title: "Intelligent Forms",
    description:
      "Build forms that adapt to every respondent and turn answers into useful insight.",
    color: "plum",
    href: "#intelligent-forms",
  },
  {
    eyebrow: "ACT",
    title: "Growth Flow",
    description:
      "Convert and keep customers with automated AI segmentation and follow-ups.",
    color: "violet",
    badge: "NEW",
    href: "#solutions",
  },
  {
    eyebrow: "LEARN",
    title: "Research Flow",
    description:
      "Make confident business decisions fast with AI-moderated studies and automated reports.",
    color: "rose",
    badge: "NEW",
    href: "#research-flow",
  },
];

const customerStories: CustomerStory[] = [
  {
    brand: "SmartBug Media",
    category: "CUSTOMER EXPERIENCE",
    title: "SmartBug Media increased sales leads by 40% with one form.",
    metric: "+40%",
    detail: "more qualified leads",
  },
  {
    brand: "Double Denim",
    category: "GROWTH",
    title: "Double Denim Marketing drove $3.67 million in sales.",
    metric: "$3.67m",
    detail: "in attributed sales",
  },
  {
    brand: "Vino",
    category: "RESEARCH",
    title: "Vino scaled customer research with a more human approach.",
    metric: "3×",
    detail: "faster customer insight",
  },
  {
    brand: "Viva",
    category: "TALENT ACQUISITION",
    title: "Viva scaled talent acquisition and cut time to hire by 75%.",
    metric: "75%",
    detail: "less time to hire",
  },
];

const integrationRows = [
  [
    "slack",
    "stripe",
    "webflow",
    "zapier",
    "ActiveCampaign",
    "Calendly",
    "CallRail",
  ],
  ["Webflow", "stripe", "slack", "klaviyo", "Intercom", "CallRail", "Calendly"],
];

export function LandingPage() {
  return (
    <main className="marketing-page">
      <LandingNavigation />
      <LandingScrollEffects />

      <section className="marketing-hero" id="platform">
        <div className="marketing-orb orb-left" />
        <div className="marketing-orb orb-right" />
        <div className="marketing-hero-copy">
          <div className="marketing-eyebrow">
            <span /> AI FORMS &amp; AUTOMATION
          </div>
          <h1>
            Your favorite forms.
            <br />
            Now with <em>AI automation.</em>
          </h1>
          <p>
            Combine AI forms and automated workflows to drive growth. Run
            in-depth research and manage the entire customer lifecycle. All in
            Typeform.
          </p>
          <Link className="marketing-cta" href="/signup">
            Get started—it&apos;s free <span>↗</span>
          </Link>
        </div>
        <div className="marketing-products" id="product-types">
          {products.map((product) => (
            <a
              href={product.href}
              className={`marketing-product ${product.color}`}
              key={product.title}
            >
              <span className="product-eyebrow">{product.eyebrow}</span>
              <span className="product-title">
                {product.title}
                {product.badge && <i>{product.badge}</i>}
              </span>
              <span className="product-description">{product.description}</span>
              <span className="product-arrow">↗</span>
            </a>
          ))}
        </div>
        <div className="hero-scroll-cue">
          <span /> Scroll to explore
        </div>
      </section>

      <HomepageProductVideo />

      <section className="marketing-story scroll-scene" id="intelligent-forms">
        <div className="story-copy">
          <span className="story-eyebrow">INTELLIGENT FORMS</span>
          <h2>
            Build forms at
            <br />
            the drop of a prompt.
          </h2>
          <p>
            With over 48 million responses collected monthly, Typeform AI builds
            best-in-class forms proven to get more data. Brand easily, customize
            everything.
          </p>
          <Link href="/signup" className="story-link">
            Explore forms <span>→</span>
          </Link>
        </div>
        <div className="story-demo intelligent-demo" aria-hidden="true">
          <div className="demo-halo" />
          <div className="demo-window">
            <div className="demo-top">
              <span />
              <span />
              <span />
              <b>FORM BUILDER</b>
            </div>
            <div className="demo-question">
              <small>
                QUESTION 01 <i>✦ AI DRAFT</i>
              </small>
              <h3>What do you think of your new product?</h3>
              <div className="demo-answer">
                Add your answer here… <kbd>↵</kbd>
              </div>
              <div className="demo-next">
                Continue <span>↗</span>
              </div>
            </div>
            <div className="demo-progress">
              <i />
            </div>
          </div>
          <div className="floating-answer-chip">✦ &nbsp; Add a follow-up</div>
          <div className="floating-choice-card">
            <span>How would you rate it?</span>
            <div>
              <i>1</i>
              <i>2</i>
              <i>3</i>
              <i>4</i>
              <i>5</i>
            </div>
          </div>
          <span className="story-star star-one">✳</span>
          <span className="story-star star-two">✦</span>
        </div>
        <div className="marketing-features">
          <article>
            <span>
              <Icon name="chart" size={15} />
            </span>
            <div>
              <b>High Response Rate</b>
              <p>
                Build forms people actually fill out with beautiful design and
                conversational logic that adapts to every response.
              </p>
            </div>
          </article>
          <article>
            <span>
              <Icon name="sparkle" size={15} />
            </span>
            <div>
              <b>Deeper Insights</b>
              <p>
                Get rich answers with video and audio responses, plus extra
                context from AI-generated follow-up questions.
              </p>
            </div>
          </article>
          <article>
            <span>
              <Icon name="forms" size={15} />
            </span>
            <div>
              <b>Advanced Analytics</b>
              <p>
                Dig into both qualitative and quantitative data with topic and
                sentiment analysis, respondent comparison, and form drop-off
                analysis.
              </p>
            </div>
          </article>
        </div>
      </section>

      <section className="growth-section scroll-scene" id="solutions">
        <div className="growth-heading">
          <h2>
            When the form ends,
            <br />
            the flow begins...
          </h2>
        </div>
        <div className="growth-layout">
          <div className="growth-visual" aria-hidden="true">
            <div className="growth-glow" />
            <div className="growth-message message-back">
              <span>NEW CONTACT</span>
              <b>Meet Jordan</b>
              <small>Interested in a product tour</small>
            </div>
            <div className="growth-phone">
              <div className="growth-phone-top">
                <span /> GROWTH FLOW
              </div>
              <div className="growth-person">
                <i>J</i>
                <span>
                  <b>Jordan Lee</b>
                  <small>Product team</small>
                </span>
              </div>
              <div className="growth-chat">
                Thanks for your interest. Want to see how it works?
              </div>
              <div className="growth-chat answer">
                Yes, that would be great!
              </div>
              <div className="growth-video-frame">
                <div className="video-play">▶</div>
                <span>Personalized follow-up</span>
              </div>
            </div>
            <div className="growth-metric">
              <span>LEAD SCORE</span>
              <b>92</b>
              <small>High intent</small>
            </div>
            <div className="growth-form-scene">
              <div className="growth-lime-glow" />
              <div className="growth-form-card">
                <div className="growth-form-copy">
                  <span>FitCo</span>
                  <b>Share your email for a free virtual class</b>
                  <small>robin@email.com</small>
                  <i>Submit</i>
                </div>
                <div className="growth-form-person">
                  <span />
                  <i />
                </div>
              </div>
              <div className="growth-signup-card">
                <small>✦ &nbsp; matthew@fitco.com</small>
                <b>Sign up for more classes!</b>
                <i>Get membership</i>
              </div>
              <div className="growth-contact-card">
                <b>♧</b>
                <span>Contact added to</span>
                <i>PROSPECT LIST</i>
              </div>
            </div>
            <span className="growth-star">✦</span>
          </div>
          <div className="growth-copy">
            <span className="growth-kicker">
              GROWTH FLOW <i>NEW</i>
            </span>
            <h3>
              Be proactive with
              <br />
              customer data
            </h3>
            <p>
              Set up automations that convert and keep customers for you. As
              opportunities arise, Growth Flow steps in to enrich leads, create
              segments, and send personalized messages.
            </p>
            <Link href="/signup" className="growth-button">
              Explore Growth Flow
            </Link>
          </div>
        </div>
        <div className="growth-features">
          <article>
            <span>
              <Icon name="people" size={14} />
            </span>
            <div>
              <b>Instant Lead Capture</b>
              <p>
                Close deals directly in your forms. Capture e-signatures,
                schedule meetings with Google Calendar and Calendly, and accept
                payments with Stripe and PayPal.
              </p>
            </div>
          </article>
          <article>
            <span>
              <Icon name="chart" size={14} />
            </span>
            <div>
              <b>Data Enrichment</b>
              <p>
                Enrich data to complete customer profiles, with industry-leading
                match rates of up to 92% for B2B companies and 71% for B2C
                companies.
              </p>
            </div>
          </article>
          <article>
            <span>
              <Icon name="sparkle" size={14} />
            </span>
            <div>
              <b>Customer Engagement</b>
              <p>
                Follow up instantly across email, SMS, and your favorite tools.
                Trigger personalized workflows from any form submission or
                contact update.
              </p>
            </div>
          </article>
        </div>
      </section>

      <section className="research-section scroll-scene" id="research-flow">
        <div className="research-layout">
          <div className="research-copy">
            <span className="story-eyebrow">
              RESEARCH FLOW <i>NEW</i>
            </span>
            <h2>
              Run fast research,
              <br />
              moderated by AI.
            </h2>
            <p>
              Make data-backed business decisions with Research Flow. It builds
              your research study, conducts 1000s of AI-moderated interviews at
              once, and analyzes the findings. Fast.
            </p>
            <Link href="/signup" className="story-link">
              Explore Research Flow <span>→</span>
            </Link>
          </div>
          <div className="research-art" aria-hidden="true">
            <div className="research-orbit orbit-a" />
            <div className="research-orbit orbit-b" />
            <div className="research-study-card">
              <div className="research-interview">
                <span>RESEARCH FLOW</span>
                <b>How did the new experience feel?</b>
                <small>
                  “It was easy to find what I needed, and I knew what to do
                  next.”
                </small>
                <i>
                  <em />
                </i>
              </div>
              <div className="research-person">
                <div className="research-person-hair" />
                <div className="research-person-face" />
                <div className="research-person-body" />
                <div className="research-play">▶</div>
              </div>
            </div>
            <div className="research-report">
              <span>✦</span>
              <b>Executive summary</b>
              <small>Customers value a clear, simple experience.</small>
              <i />
              <i />
              <i />
            </div>
            <div className="research-note note-a">
              <span>INTERVIEW INSIGHT</span>
              <b>“Easy to find what I needed.”</b>
            </div>
          </div>
        </div>
        <div className="research-features">
          <article>
            <span>
              <Icon name="sparkle" size={14} />
            </span>
            <div>
              <b>Fast Insights</b>
              <p>
                Get insights in hours, not weeks. AI handles recruiting,
                moderating, and synthesizing research studies from start to
                finish.
              </p>
            </div>
          </article>
          <article>
            <span>
              <Icon name="chart" size={14} />
            </span>
            <div>
              <b>Qualitative &amp; Quantitative</b>
              <p>
                Run AI-moderated text, video, and voice interviews at survey
                scale in one platform. Capture tone, hesitation, and the
                reasoning behind every answer.
              </p>
            </div>
          </article>
          <article>
            <span>
              <Icon name="people" size={14} />
            </span>
            <div>
              <b>Verified Panel Recruitment</b>
              <p>
                Use 400+ targeting criteria to reach the right audience, with
                built-in incentive management so you need fewer tools.
              </p>
            </div>
          </article>
        </div>
      </section>

      <LandingCustomerStories stories={customerStories} />

      <section className="integrations-section" id="integrations">
        <div className="integrations-showcase">
          <p>Connect Typeform to the tools you already use</p>
          <h2>Integrate with your tech stack</h2>
          <div
            className="integration-logos"
            aria-label="Available integrations"
          >
            {integrationRows.map((row, rowIndex) => (
              <div className="integration-logo-row" key={rowIndex}>
                <div className={`integration-logo-track track-${rowIndex + 1}`}>
                  {row.map((name, index) => (
                    <b
                      className={`integration-logo-tile logo-${name.toLowerCase().replace(/[^a-z]/g, "")}`}
                      key={`${name}-${index}`}
                    >
                      {name}
                    </b>
                  ))}
                  <div className="integration-logo-copy" aria-hidden="true">
                    {row.map((name, index) => (
                      <b
                        className={`integration-logo-tile logo-${name.toLowerCase().replace(/[^a-z]/g, "")}`}
                        key={`${name}-copy-${index}`}
                      >
                        {name}
                      </b>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Link href="/signup" className="integrations-button">
            View integrations <span>→</span>
          </Link>
        </div>
      </section>

      <section className="marketing-bottom" id="pricing">
        <span>YOUR NEXT GOOD QUESTION STARTS HERE</span>
        <h2>
          AI forms and automation.
          <br />
          All in Typeform.
        </h2>
        <Link className="marketing-cta" href="/signup">
          Get started—it&apos;s free <span>↗</span>
        </Link>
      </section>
      <footer className="marketing-footer" id="resources">
        <div className="footer-column">
          <b>PRODUCT</b>
          <Link href="/signup">Pricing</Link>
          <Link href="#solutions">Enterprise <span className="footer-chevron">⌄</span></Link>
        </div>
        <div className="footer-column">
          <b>TEMPLATES</b>
          <Link href="/signup">Popular templates <span className="footer-chevron">⌄</span></Link>
          <Link href="/signup">Recent templates <span className="footer-chevron">⌄</span></Link>
          <Link href="/signup">Popular categories <span className="footer-chevron">⌄</span></Link>
          <Link href="/signup">Recent categories <span className="footer-chevron">⌄</span></Link>
        </div>
        <div className="footer-column">
          <b>INTEGRATIONS</b>
          <Link href="#integrations">Popular integration apps <span className="footer-chevron">⌄</span></Link>
          <Link href="#integrations">More integration apps <span className="footer-chevron">⌄</span></Link>
          <Link href="#integrations">Popular app categories <span className="footer-chevron">⌄</span></Link>
          <Link href="#integrations">More app categories <span className="footer-chevron">⌄</span></Link>
        </div>
        <div className="footer-column">
          <b>RESOURCES</b>
          <Link href="#stories">Blog</Link>
          <Link href="#intelligent-forms">Guides</Link>
          <Link href="/login">Help center</Link>
          <Link href="/login">Community</Link>
          <Link href="#research-flow">Tutorials</Link>
          <Link href="/login">FAQs</Link>
          <Link href="/login">Why Typeform? <span className="footer-chevron">⌄</span></Link>
          <Link href="/login">Referral program</Link>
          <Link href="/login">Partners <span className="footer-chevron">⌄</span></Link>
          <Link href="/login">System status</Link>
          <Link href="/login">Developers / API</Link>
          <Link href="/login">AI Info</Link>
        </div>
        <div className="footer-column">
          <b>GET TO KNOW US</b>
          <Link href="/signup">About us</Link>
          <Link href="/signup">Careers</Link>
          <Link href="/signup">Contact sales</Link>
          <Link href="/signup">Legal</Link>
          <Link href="/signup">Newsletter</Link>
          <div className="footer-socials">
            <a href="#stories" aria-label="Facebook">
              f
            </a>
            <a href="#stories" aria-label="X">
              𝕏
            </a>
            <a href="#stories" aria-label="Instagram">
              ◎
            </a>
            <a href="#stories" aria-label="YouTube">
              ▶
            </a>
            <a href="#stories" aria-label="LinkedIn">
              in
            </a>
          </div>
        </div>
        <div className="footer-bottom">
          <div>
            <Link href="/login">Cookie settings</Link>
            <Link href="/login">Check our cookies policy to delete cookies</Link>
            <Link href="/login">Report abuse</Link>
          </div>
          <span>© Typeform</span>
        </div>
      </footer>
      <AskTyWidget />
    </main>
  );
}
