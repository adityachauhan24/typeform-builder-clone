import Link from "next/link";
import { Icon } from "./icon";

const products = [
  { eyebrow: "ASK", title: "Intelligent Forms", description: "Build conversations that adapt to every answer and bring useful insight into focus.", color: "plum" },
  { eyebrow: "ACT", title: "Growth Flow", description: "Turn new interest into meaningful follow-ups, guided by the answers people share.", color: "violet", badge: "NEW" },
  { eyebrow: "LEARN", title: "Research Flow", description: "Hear the reasons behind decisions and turn interviews into clear findings.", color: "rose", badge: "NEW" },
];

export function LandingPage() {
  return <main className="marketing-page">
    <header className="marketing-header">
      <Link className="marketing-brand" href="/" aria-label="Typeform home"><span className="marketing-logo"><i/><i/></span><span>Typeform</span></Link>
      <nav className="marketing-links" aria-label="Main navigation"><a href="#platform">Platform <span>⌄</span></a><a href="#solutions">Solutions <span>⌄</span></a><a href="#resources">Resources <span>⌄</span></a><a href="#pricing">Pricing</a></nav>
      <div className="marketing-account"><Link href="/login">Log in</Link><a className="sales-link" href="#pricing">Contact sales</a><Link className="marketing-signup" href="/signup">Sign up</Link></div>
    </header>

    <section className="marketing-hero" id="platform">
      <div className="marketing-orb orb-left"/><div className="marketing-orb orb-right"/>
      <div className="marketing-hero-copy"><div className="marketing-eyebrow"><span/> FORMS &amp; AUTOMATION</div><h1>Your favorite forms.<br/>Now with <em>AI automation.</em></h1><p>Bring forms, follow-ups, and research together in one thoughtful workspace.</p><Link className="marketing-cta" href="/signup">Get started—it&apos;s free <span>↗</span></Link></div>
      <div className="marketing-products" id="solutions">{products.map((product, index) => <Link href={index === 0 ? "/signup" : "/signup"} className={`marketing-product ${product.color}`} key={product.title}><span className="product-eyebrow">{product.eyebrow}</span><span className="product-title">{product.title}{product.badge && <i>{product.badge}</i>}</span><span className="product-description">{product.description}</span><span className="product-arrow">↗</span></Link>)}</div>
      <div className="hero-scroll-cue"><span/> Scroll to explore</div>
    </section>

    <section className="marketing-story scroll-scene" id="forms">
      <div className="story-copy"><span className="story-eyebrow">INTELLIGENT FORMS</span><h2>Build forms at<br/>the drop of a prompt.</h2><p>Describe what you want to learn. Start with a thoughtful first draft, then make every question your own.</p><Link href="/signup" className="story-link">Explore forms <span>→</span></Link></div>
      <div className="story-demo intelligent-demo" aria-hidden="true"><div className="demo-halo"/><div className="demo-window"><div className="demo-top"><span/><span/><span/><b>FORM BUILDER</b></div><div className="demo-question"><small>QUESTION 01 <i>✦ AI DRAFT</i></small><h3>What do you think of your new product?</h3><div className="demo-answer">Add your answer here… <kbd>↵</kbd></div><div className="demo-next">Continue <span>↗</span></div></div><div className="demo-progress"><i/></div></div><div className="floating-answer-chip">✦ &nbsp; Add a follow-up</div><div className="floating-choice-card"><span>How would you rate it?</span><div><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i></div></div><span className="story-star star-one">✳</span><span className="story-star star-two">✦</span></div>
      <div className="marketing-features"><article><span><Icon name="chart" size={15}/></span><div><b>High response rate</b><p>Keep people engaged with one clear question at a time.</p></div></article><article><span><Icon name="sparkle" size={15}/></span><div><b>Deeper insights</b><p>Invite richer answers with a focused, friendly flow.</p></div></article><article><span><Icon name="forms" size={15}/></span><div><b>Advanced analytics</b><p>See patterns across every answer in one place.</p></div></article></div>
    </section>

    <section className="growth-section scroll-scene" id="solutions"><div className="growth-heading"><span className="story-eyebrow">GROWTH FLOW · NEW</span><h2>When the form ends,<br/>the flow begins...</h2></div><div className="growth-layout"><div className="growth-visual" aria-hidden="true"><div className="growth-glow"/><div className="growth-message message-back"><span>NEW CONTACT</span><b>Meet Jordan</b><small>Interested in a product tour</small></div><div className="growth-phone"><div className="growth-phone-top"><span/> GROWTH FLOW</div><div className="growth-person"><i>J</i><span><b>Jordan Lee</b><small>Product team</small></span></div><div className="growth-chat">Thanks for your interest. Want to see how it works?</div><div className="growth-chat answer">Yes, that would be great!</div><div className="growth-video-frame"><div className="video-play">▶</div><span>Personalized follow-up</span></div></div><div className="growth-metric"><span>LEAD SCORE</span><b>92</b><small>High intent</small></div><span className="growth-star">✦</span></div><div className="growth-copy"><span className="growth-kicker">GROWTH FLOW <i>NEW</i></span><h3>Be proactive with<br/>customer data.</h3><p>Connect what people tell you to the next thoughtful action. Create segments, personalize follow-ups, and keep the conversation moving.</p><Link href="/signup" className="growth-button">Explore Growth Flow</Link></div></div><div className="growth-features"><article><span><Icon name="plus" size={14}/></span><div><b>Instant lead capture</b><p>Make it easy for interested people to take the next step.</p></div></article><article><span><Icon name="chart" size={14}/></span><div><b>Data enrichment</b><p>Bring useful context together around every response.</p></div></article><article><span><Icon name="sparkle" size={14}/></span><div><b>Customer engagement</b><p>Send a relevant follow-up while interest is fresh.</p></div></article></div></section>

    <section className="research-section scroll-scene" id="research"><div className="research-copy"><span className="story-eyebrow">RESEARCH FLOW · NEW</span><h2>Get to the why,<br/>with room to listen.</h2><p>Bring interviews and insights into one clear research journey. Capture perspective, organize themes, and make confident decisions.</p><Link href="/signup" className="story-link">Explore Research Flow <span>→</span></Link></div><div className="research-art" aria-hidden="true"><div className="research-orbit orbit-a"/><div className="research-orbit orbit-b"/><div className="research-note note-a"><span>INTERVIEW INSIGHT</span><b>“The setup felt simple.”</b></div><div className="research-note note-b"><span>TOPIC DETECTED</span><b>Ease of use</b><i>••••••••</i></div><div className="research-core"><span>✦</span><b>Listen closer.</b><small>Find the signal in every story.</small></div></div></section>

    <section className="marketing-bottom" id="pricing"><span>YOUR NEXT GOOD QUESTION STARTS HERE</span><h2>Make something people<br/>want to answer.</h2><Link className="marketing-cta" href="/signup">Start for free <span>↗</span></Link></section>
    <footer className="marketing-footer" id="resources"><Link className="marketing-brand" href="/"><span className="marketing-logo"><i/><i/></span><span>Typeform</span></Link><span>Forms that feel like a conversation.</span><div><Link href="/login">Log in</Link><Link href="/signup">Sign up</Link></div></footer>
  </main>;
}
