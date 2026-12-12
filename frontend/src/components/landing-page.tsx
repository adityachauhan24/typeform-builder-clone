import Link from "next/link";
import { Icon } from "./icon";
import { AskTyWidget } from "./ask-ty-widget";

const products = [
  { eyebrow: "ASK", title: "Intelligent Forms", description: "Build forms that adapt to every respondent and turn answers into useful insight.", color: "plum", href: "#intelligent-forms" },
  { eyebrow: "ACT", title: "Growth Flow", description: "Convert interest into thoughtful follow-ups with automated customer journeys.", color: "violet", badge: "NEW", href: "#solutions" },
  { eyebrow: "LEARN", title: "Research Flow", description: "Make confident business decisions with AI-moderated studies and clear reports.", color: "rose", badge: "NEW", href: "#research-flow" },
];

const customerStories = [
  { brand: "Northstar", category: "CUSTOMER EXPERIENCE", title: "A better first question changed how teams listen.", metric: "2.4×", detail: "more useful feedback" },
  { brand: "Studio Finch", category: "GROWTH", title: "From a new lead to a personal follow-up, automatically.", metric: "38%", detail: "more qualified leads" },
  { brand: "Goodfield", category: "RESEARCH", title: "Turning everyday answers into a clearer next step.", metric: "6 hrs", detail: "saved each week" },
];

export function LandingPage() {
  return <main className="marketing-page">
    <header className="marketing-header">
      <Link className="marketing-brand" href="/" aria-label="Typeform home"><span className="marketing-logo"><i/><i/></span><span>Typeform</span></Link>
      <nav className="marketing-links" aria-label="Main navigation"><a href="#platform">Platform <span>⌄</span></a><a href="#solutions">Solutions <span>⌄</span></a><a href="#stories">Resources <span>⌄</span></a><a href="#pricing">Pricing</a></nav>
      <div className="marketing-account"><Link href="/login">Log in</Link><a className="sales-link" href="#pricing">Contact sales</a><Link className="marketing-signup" href="/signup">Sign up</Link></div>
    </header>

    <section className="marketing-hero" id="platform">
      <div className="marketing-orb orb-left"/><div className="marketing-orb orb-right"/>
      <div className="marketing-hero-copy"><div className="marketing-eyebrow"><span/> AI FORMS &amp; AUTOMATION</div><h1>Your favorite forms.<br/>Now with <em>AI automation.</em></h1><p>Combine AI forms and automated workflows to drive growth. Run in-depth research and manage the entire customer lifecycle. All in Typeform.</p><Link className="marketing-cta" href="/signup">Get started—it&apos;s free <span>↗</span></Link></div>
      <div className="marketing-products" id="product-types">{products.map(product => <a href={product.href} className={`marketing-product ${product.color}`} key={product.title}><span className="product-eyebrow">{product.eyebrow}</span><span className="product-title">{product.title}{product.badge && <i>{product.badge}</i>}</span><span className="product-description">{product.description}</span><span className="product-arrow">↗</span></a>)}</div>
      <div className="hero-scroll-cue"><span/> Scroll to explore</div>
    </section>

    <section className="motion-sequence" aria-label="A form can start a whole conversation">
      <div className="motion-sticky">
        <div className="motion-beam"/><div className="motion-orbit motion-orbit-one"/><div className="motion-orbit motion-orbit-two"/>
        <div className="motion-canvas" aria-hidden="true">
          <div className="motion-node node-sentiment"><i>☺</i><span><b>Analyze sentiment</b><small>Find the feeling in every answer</small></span></div>
          <div className="motion-node node-report"><i>◷</i><span><b>Create report</b><small>Clear insights, ready to share</small></span></div>
          <div className="motion-node node-contact"><i><Icon name="people" size={19}/></i><span><b>Add new contact</b><small>Save to your prospect list</small></span></div>
          <div className="motion-node node-enrich"><i>✦</i><span><b>Enrich contact data</b><small>Bring useful context together</small></span></div>
          <div className="motion-node node-followup"><i>✉</i><span><b>Send follow-up email</b><small>Keep the conversation moving</small></span></div>
          <div className="motion-form-card">
            <div className="motion-form-top"><span className="fitco-wordmark">FitCo</span><span>Building better habits, one question at a time</span><i>⋯</i></div>
            <div className="motion-form-body"><div className="motion-form-question"><small>YOUR NEXT CLASS</small><h2>Share your email for a free virtual class</h2><div className="motion-input-line">Your email here <span>↵</span></div><button type="button">Submit <b>→</b></button></div><div className="motion-form-art"><span className="motion-art-label">MOVE AT YOUR PACE</span><div className="motion-art-sun"/><div className="motion-art-shape shape-one"/><div className="motion-art-shape shape-two"/><div className="motion-art-shape shape-three"/><div className="motion-art-wave"/></div></div>
            <div className="motion-form-progress"><i/></div>
          </div>
          <div className="motion-summary-card"><span className="motion-summary-icon">✦</span><div><b>Executive summary</b><p>Most customers would be interested in purchasing an e-bike.</p><i/><i/><i/></div></div>
          <div className="motion-email-card"><span>✉</span><b>robin@email.com</b><small>Added to your audience</small></div>
        </div>
        <div className="motion-caption"><span>ASK</span><b>A better question can move everything forward.</b><small>Ask once. Understand more. Take the next step.</small></div>
        <div className="motion-scroll-mark"><i/> Keep scrolling</div>
      </div>
    </section>

    <section className="marketing-story scroll-scene" id="intelligent-forms">
      <div className="story-copy"><span className="story-eyebrow">INTELLIGENT FORMS</span><h2>Build forms at<br/>the drop of a prompt.</h2><p>With over 48 million responses collected monthly, Typeform AI builds best-in-class forms proven to get more data. Brand easily, customize everything.</p><Link href="/signup" className="story-link">Explore forms <span>→</span></Link></div>
      <div className="story-demo intelligent-demo" aria-hidden="true"><div className="demo-halo"/><div className="demo-window"><div className="demo-top"><span/><span/><span/><b>FORM BUILDER</b></div><div className="demo-question"><small>QUESTION 01 <i>✦ AI DRAFT</i></small><h3>What do you think of your new product?</h3><div className="demo-answer">Add your answer here… <kbd>↵</kbd></div><div className="demo-next">Continue <span>↗</span></div></div><div className="demo-progress"><i/></div></div><div className="floating-answer-chip">✦ &nbsp; Add a follow-up</div><div className="floating-choice-card"><span>How would you rate it?</span><div><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i></div></div><span className="story-star star-one">✳</span><span className="story-star star-two">✦</span></div>
      <div className="marketing-features"><article><span><Icon name="chart" size={15}/></span><div><b>High response rate</b><p>Build forms people actually want to answer with adaptable design and conversational flow.</p></div></article><article><span><Icon name="sparkle" size={15}/></span><div><b>Deeper insights</b><p>Get rich answers with video and audio responses, follow-up questions, and AI-powered insight.</p></div></article><article><span><Icon name="forms" size={15}/></span><div><b>Advanced analytics</b><p>Dig into both qualitative and quantitative data with topic and sentiment analysis.</p></div></article></div>
    </section>

    <section className="growth-section scroll-scene" id="solutions">
      <div className="growth-heading"><span className="story-eyebrow">GROWTH FLOW <i>NEW</i></span><h2>When the form ends,<br/>the flow begins...</h2></div>
      <div className="growth-layout"><div className="growth-visual" aria-hidden="true"><div className="growth-glow"/><div className="growth-message message-back"><span>NEW CONTACT</span><b>Meet Jordan</b><small>Interested in a product tour</small></div><div className="growth-phone"><div className="growth-phone-top"><span/> GROWTH FLOW</div><div className="growth-person"><i>J</i><span><b>Jordan Lee</b><small>Product team</small></span></div><div className="growth-chat">Thanks for your interest. Want to see how it works?</div><div className="growth-chat answer">Yes, that would be great!</div><div className="growth-video-frame"><div className="video-play">▶</div><span>Personalized follow-up</span></div></div><div className="growth-metric"><span>LEAD SCORE</span><b>92</b><small>High intent</small></div><span className="growth-star">✦</span></div><div className="growth-copy"><span className="growth-kicker">GROWTH FLOW <i>NEW</i></span><h3>Be proactive with<br/>customer data.</h3><p>Set up automations that convert and keep customers for you. As opportunities arise, Growth Flow steps in to enrich leads, create segments, and send personalized messages.</p><Link href="/signup" className="growth-button">Explore Growth Flow</Link></div></div>
      <div className="growth-features"><article><span><Icon name="people" size={14}/></span><div><b>Instant lead capture</b><p>Close deals directly in your forms. Capture e-signatures, schedule meetings, and accept payments.</p></div></article><article><span><Icon name="chart" size={14}/></span><div><b>Data enrichment</b><p>Enrich data to complete customer profiles, with industry-leading match rates.</p></div></article><article><span><Icon name="sparkle" size={14}/></span><div><b>Customer engagement</b><p>Follow up instantly across email, SMS, and your favorite tools.</p></div></article></div>
    </section>

    <section className="research-section scroll-scene" id="research-flow"><div className="research-copy"><span className="story-eyebrow">RESEARCH FLOW <i>NEW</i></span><h2>Get to the why,<br/>with room to listen.</h2><p>Make confident business decisions fast with AI-moderated studies and automated reports. Hear every perspective, then find the signal in every story.</p><Link href="/signup" className="story-link">Explore Research Flow <span>→</span></Link></div><div className="research-art" aria-hidden="true"><div className="research-orbit orbit-a"/><div className="research-orbit orbit-b"/><div className="research-note note-a"><span>INTERVIEW INSIGHT</span><b>“The setup felt simple.”</b></div><div className="research-note note-b"><span>TOPIC DETECTED</span><b>Ease of use</b><i>••••••••</i></div><div className="research-core"><span>✦</span><b>Listen closer.</b><small>Find the signal in every story.</small></div><div className="research-play">▶</div></div></section>

    <section className="customer-stories" id="stories"><div className="customer-logos"><span>Trusted by teams at</span><b>Calendly</b><b>Microsoft</b><b>L&apos;OCCITANE</b><b>HubSpot</b><b>HERMÈS</b></div><div className="customer-stories-heading"><span className="story-eyebrow">BETTER QUESTIONS, BETTER OUTCOMES</span><h2>Good conversations<br/>make a difference.</h2></div><div className="customer-story-grid">{customerStories.map(story => <article className="customer-story-card" key={story.brand}><div className="customer-story-art"><span>{story.brand}</span><i/><b>{story.metric}</b></div><small>{story.category}</small><h3>{story.title}</h3><div className="customer-story-result"><b>{story.metric}</b><span>{story.detail}</span></div></article>)}</div></section>

    <section className="marketing-bottom" id="pricing"><span>YOUR NEXT GOOD QUESTION STARTS HERE</span><h2>Make something people<br/>want to answer.</h2><Link className="marketing-cta" href="/signup">Get started—it&apos;s free <span>↗</span></Link><small>No credit card required</small></section>
    <footer className="marketing-footer"><div className="marketing-footer-main"><Link className="marketing-brand" href="/"><span className="marketing-logo"><i/><i/></span><span>Typeform</span></Link><span>Forms that feel like a conversation.</span></div><div className="footer-column"><b>PRODUCT</b><Link href="/signup">Forms</Link><Link href="/signup">Pricing</Link><Link href="#solutions">Growth Flow</Link></div><div className="footer-column"><b>RESOURCES</b><Link href="#stories">Customer stories</Link><Link href="#intelligent-forms">Guides</Link><Link href="#research-flow">Research Flow</Link></div><div className="footer-column"><b>COMPANY</b><Link href="/signup">About us</Link><Link href="/signup">Careers</Link><Link href="/signup">Contact</Link></div><div className="footer-column"><b>GET TO KNOW US</b><Link href="/login">Log in</Link><Link href="/signup">Sign up</Link><div className="footer-socials"><a href="#stories" aria-label="Instagram">◎</a><a href="#stories" aria-label="LinkedIn">in</a><a href="#stories" aria-label="YouTube">▶</a></div></div><div className="footer-bottom"><span>© 2026 Typeform clone. Made for better conversations.</span><div><Link href="/login">Privacy</Link><Link href="/login">Terms</Link><Link href="#platform">Cookie settings</Link></div></div></footer>
    <AskTyWidget/>
  </main>;
}
