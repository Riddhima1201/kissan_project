import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown, ArrowRight, ArrowUpRight, Bookmark, Check, ChevronDown, ChevronRight,
  CircleHelp, CloudSun, Droplets, FileText, Headphones, History, Home,
  ImagePlus, Landmark, Leaf, LoaderCircle, MapPin, Menu, MessageCircle, Mic,
  MicOff, MoreHorizontal, Plus, Search, Send, Settings2, ShieldCheck, Sprout,
  Sun, Volume2, Wheat, Wind, X, ScanLine,
} from "lucide-react";
import { askAssistant, getSchemes, getWeather } from "./api";
import { DEFAULT_PROFILE, getConversations, getProfile, getSavedItems, saveConversations, saveProfile, toggleSavedItem } from "./storage";
import { LANGUAGES, NAV_ITEMS } from "./types";
import { translate } from "./i18n";
import type { ChatMessage, Conversation, FarmerProfile, Page } from "./types";

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const fmtTime = (date: string) => new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
let speechRun = 0;

function stopSpeech(): void {
  speechRun += 1;
  window.speechSynthesis?.cancel();
}

function speakText(text: string, language: string, onEnd: () => void, onError: () => void): boolean {
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return false;

  const synthesis = window.speechSynthesis;
  const run = ++speechRun;
  synthesis.cancel();
  synthesis.resume();
  const voice = synthesis.getVoices().find((item) => item.lang.toLowerCase() === language.toLowerCase())
    || synthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith(language.slice(0, 2).toLowerCase()));
  const words = text.trim().split(/\s+/);
  const chunks: string[] = [];
  let chunk = "";
  for (const word of words) {
    if (chunk && `${chunk} ${word}`.length > 180) {
      chunks.push(chunk);
      chunk = word;
    } else {
      chunk = chunk ? `${chunk} ${word}` : word;
    }
  }
  if (chunk) chunks.push(chunk);

  let index = 0;
  const playNext = () => {
    if (run !== speechRun) return;
    if (index >= chunks.length) {
      onEnd();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(chunks[index++]);
    utterance.lang = language;
    utterance.rate = 0.95;
    if (voice) utterance.voice = voice;
    utterance.onend = playNext;
    utterance.onerror = (event) => {
      if (run !== speechRun || event.error === "canceled" || event.error === "interrupted") return;
      speechRun += 1;
      onError();
    };
    synthesis.speak(utterance);
  };
  playNext();
  return true;
}

function Icon({ name, size = 19 }: { name: string; size?: number }) {
  const icons: Record<string, typeof Home> = {
    home: Home, mic: Mic, scan: ScanLine, cloud: CloudSun,
    landmark: Landmark,
  };
  const Component = icons[name] || Home;
  return <Component size={size} strokeWidth={1.8} aria-hidden="true" />;
}

function App() {
  const [page, setPage] = useState<Page>("home");
  const [profile, setProfile] = useState<FarmerProfile>(getProfile);
  const [conversations, setConversations] = useState<Conversation[]>(getConversations);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "info" | "error" } | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [saved, setSaved] = useState(getSavedItems);

  const notify = (message: string) => setToast({ message, tone: "info" });
  const notifyError = (message: string) => setToast({ message, tone: "error" });

  useEffect(() => { saveConversations(conversations); }, [conversations]);
  useEffect(() => {
    document.documentElement.lang = LANGUAGES[profile.language]?.speechCode.split("-")[0] || "en";
  }, [profile.language]);
  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 5200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const openAssistant = () => {
    setPage("assistant");
    setSelectedConversation(null);
  };
  const startConversation = (text?: string) => {
    const now = new Date().toISOString();
    const conversation: Conversation = {
      id: newId(),
      title: text?.slice(0, 48) || "New conversation",
      updatedAt: now,
      messages: [],
    };
    setConversations((items) => [conversation, ...items]);
    setSelectedConversation(conversation.id);
    setPage("assistant");
  };
  const openConversation = (conversation: Conversation) => {
    setSelectedConversation(conversation.id);
    setPage("assistant");
  };
  const currentConversation = conversations.find((item) => item.id === selectedConversation);
  const go = (nextPage: Page) => {
    setPage(nextPage);
    setMobileMenu(false);
  };
  const toggleSave = (id: string) => setSaved(toggleSavedItem(id));

  return (
    <div className={`app-shell ${page === "home" ? "landing-shell" : ""}`}>
      {page !== "home" && <Sidebar page={page} go={go} profile={profile} />}
      <div className="main-column">
        <Header page={page} go={go} profile={profile} setProfile={setProfile} setMobileMenu={setMobileMenu} />
        {mobileMenu && page !== "home" && <MobileMenu page={page} go={go} language={profile.language} close={() => setMobileMenu(false)} />}
        <main className={page === "home" ? "landing-main" : "page-main"}>
          {page === "home" && <Landing go={go} openAssistant={openAssistant} language={profile.language} />}
          {page === "dashboard" && <Dashboard profile={profile} conversations={conversations} openAssistant={openAssistant} startConversation={startConversation} go={go} openConversation={openConversation} />}
          {page === "assistant" && <Assistant
            conversation={currentConversation}
            conversations={conversations}
            profile={profile}
            setProfile={setProfile}
            setConversations={setConversations}
            setSelectedConversation={setSelectedConversation}
            startConversation={startConversation}
            toast={notify}
            toastError={notifyError}
          />}
          {page === "doctor" && <CropDoctor profile={profile} toast={notify} toastError={notifyError} />}
          {page === "weather" && <WeatherPage profile={profile} setProfile={setProfile} />}
          {page === "schemes" && <SchemesPage language={profile.language} saved={saved} toggleSave={toggleSave} />}
          {page === "profile" && <ProfilePage profile={profile} setProfile={setProfile} toast={notify} />}
          {page === "history" && <HistoryPage language={profile.language} conversations={conversations} openConversation={openConversation} removeConversation={(id) => setConversations((items) => items.filter((item) => item.id !== id))} />}
        </main>
      </div>
      {toast && <div className={`toast ${toast.tone === "error" ? "toast-error" : ""}`} role={toast.tone === "error" ? "alert" : "status"}>{toast.tone === "error" ? <CircleHelp size={18} /> : <Check size={18} />}{toast.message}</div>}
      {page !== "home" && <MobileNav page={page} go={go} language={profile.language} />}
    </div>
  );
}

function Header({ page, go, profile, setProfile, setMobileMenu }: { page: Page; go: (p: Page) => void; profile: FarmerProfile; setProfile: React.Dispatch<React.SetStateAction<FarmerProfile>>; setMobileMenu: (v: boolean) => void }) {
  const title = page === "home" ? "" : translate(profile.language, NAV_ITEMS.find((item) => item.id === page)?.label || (page === "profile" ? "Farm profile" : "Farming history"));
  const changeLanguage = (language: string) => {
    const nextProfile = { ...profile, language };
    setProfile(nextProfile);
    saveProfile(nextProfile);
  };
  return (
    <header className={`topbar ${page === "home" ? "topbar-landing" : ""}`}>
      {page !== "home" && <button className="mobile-menu-button icon-button" onClick={() => setMobileMenu(true)} aria-label="Open navigation"><Menu size={23} /></button>}
      <button className="brand-lockup" onClick={() => go(page === "home" ? "home" : "dashboard")} aria-label="KisanVoice home">
        <span className="brand-mark"><Sprout size={24} strokeWidth={2.2} /></span>
        <span className="brand-name">kisan<span>voice</span></span>
      </button>
      {page !== "home" && <span className="topbar-page-title">{title}</span>}
      <div className="topbar-actions">
        {profile.location && <span className="location-pill"><MapPin size={14} />{profile.location}</span>}
        <label className="language-select"><span className="language-dot" /><span className="sr-only">Choose website language</span><select value={profile.language} onChange={(event) => changeLanguage(event.target.value)} aria-label="Choose website language">{Object.entries(LANGUAGES).map(([code, language]) => <option key={code} value={code}>{language.label}</option>)}</select><ChevronDown size={14} /></label>
        {page !== "home" && <button className="profile-avatar" onClick={() => go("profile")} aria-label="Open farm profile">{profile.name ? profile.name.charAt(0).toUpperCase() : "F"}</button>}
        {page === "home" && <button className="button button-outline button-small" onClick={() => go("dashboard")}>Open my farm <ArrowRight size={16} /></button>}
      </div>
    </header>
  );
}

function Sidebar({ page, go, profile }: { page: Page; go: (p: Page) => void; profile: FarmerProfile }) {
  const t = (text: string) => translate(profile.language, text);
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="sidebar-eyebrow">{t("YOUR FARM COMPANION")}</div>
        <nav className="side-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => go(item.id)}>
              <Icon name={item.icon} size={19} /><span>{t(item.label)}</span>
              {item.id === "assistant" && <span className="nav-live-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-eyebrow">{t("MY SPACE")}</div>
        <button className={`nav-item ${page === "history" ? "active" : ""}`} onClick={() => go("history")}><History size={19} /><span>{t("Farming history")}</span></button>
        <button className={`nav-item ${page === "profile" ? "active" : ""}`} onClick={() => go("profile")}><Settings2 size={19} /><span>{t("Farm profile")}</span></button>
      </div>
      <div className="sidebar-bottom">
        <div className="help-card">
          <span className="help-plant"><Sprout size={19} /></span>
          <p>Good farming starts with a good question.</p>
          <button onClick={() => go("assistant")}>Ask your question <ArrowRight size={14} /></button>
        </div>
        <div className="sidebar-user">
          <div className="sidebar-user-avatar">{profile.name ? profile.name.charAt(0).toUpperCase() : "K"}</div>
          <div className="sidebar-user-copy"><strong>{profile.name || "Your farm"}</strong><span>{profile.location || "Add your location"}</span></div>
          <button className="icon-button subtle" onClick={() => go("profile")} aria-label="Edit profile"><MoreHorizontal size={19} /></button>
        </div>
      </div>
    </aside>
  );
}

function MobileMenu({ page, go, language, close }: { page: Page; go: (p: Page) => void; language: string; close: () => void }) {
  const t = (text: string) => translate(language, text);
  return <div className="mobile-menu-backdrop" onClick={close}><div className="mobile-menu-panel" onClick={(event) => event.stopPropagation()}>
    <div className="mobile-menu-heading"><span>{t("Explore KisanVoice")}</span><button className="icon-button" onClick={close} aria-label={t("Close menu")}><X size={20} /></button></div>
    {NAV_ITEMS.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => go(item.id)}><Icon name={item.icon} /><span>{t(item.label)}</span></button>)}
    <button className={`nav-item ${page === "history" ? "active" : ""}`} onClick={() => go("history")}><History size={19} /><span>{t("Farming history")}</span></button>
    <button className={`nav-item ${page === "profile" ? "active" : ""}`} onClick={() => go("profile")}><Settings2 size={19} /><span>{t("Farm profile")}</span></button>
  </div></div>;
}

function MobileNav({ page, go, language }: { page: Page; go: (p: Page) => void; language: string }) {
  const items = [NAV_ITEMS[0], NAV_ITEMS[1], NAV_ITEMS[2], NAV_ITEMS[3]];
  return <nav className="mobile-bottom-nav" aria-label="Quick navigation">
    {items.map((item) => <button key={item.id} onClick={() => go(item.id)} className={page === item.id ? "selected" : ""} aria-current={page === item.id ? "page" : undefined}>
      <Icon name={item.icon} size={20} /><span>{translate(language, item.id === "assistant" ? "Ask KisanVoice" : item.id === "dashboard" ? "My farm" : item.id === "doctor" ? "Crop doctor" : "Weather")}</span>
    </button>)}
  </nav>;
}

function Landing({ go, openAssistant, language }: { go: (p: Page) => void; openAssistant: () => void; language: string }) {
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const t = (text: string) => translate(language, text);
  return <div className="landing-page">
    <section className="hero-section">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-leaf"><Leaf size={14} /></span> A LITTLE MORE CONFIDENCE, EVERY SEASON</div>
        <h1>Farming Made<br /><span>Smarter.</span> Just Speak.</h1>
        <p className="brand-tagline">Your Farm. Your Language. Your AI Assistant.</p>
        <p className="hero-description">Your personal AI farming assistant that understands your language and helps you make better farming decisions.</p>
        <div className="hero-buttons">
          <button className="button button-primary button-large" onClick={openAssistant}><Mic size={19} fill="currentColor" /> Talk to KisanVoice <ArrowRight size={17} /></button>
          <button className="button button-link button-large" onClick={() => document.getElementById("features")?.scrollIntoView({ behavior: "smooth" })}>Explore features <ArrowDown size={16} /></button>
        </div>
        <div className="hero-trust"><div className="trust-avatars"><span>क</span><span>ਖ</span><span>ப</span><span>ব</span></div><div><strong>Made for Bharat's farmers</strong><small>Speak naturally. Farm confidently.</small></div></div>
      </div>
      <div className="hero-visual">
        <div className="hero-sun" />
        <div className="hero-image-frame">
          <img src="/farmer-hero.svg" alt="Illustration of an Indian farmer using a smartphone in a green field" />
          <div className="hero-image-shade" />
          <div className="farmer-caption"><span className="caption-icon"><Sprout size={18} /></span><span><b>Growing with you</b><small>Every season. Every question.</small></span></div>
          <div className="voice-orb-wrap"><span className="voice-orb-wave wave-one" /><span className="voice-orb-wave wave-two" /><button className="voice-orb" onClick={openAssistant} aria-label="Start talking to KisanVoice"><Mic size={29} fill="currentColor" /></button></div>
          <div className="voice-bubble"><span className="bubble-dot" /> Your farm. Your language.</div>
        </div>
        <div className="hero-float-card"><span className="float-icon"><MessageCircle size={19} /></span><span><strong>Ask anything</strong><small>Get answers in your language</small></span><ArrowUpRight size={17} /></div>
        <span className="hero-scribble">Growing together <span>✳</span></span>
      </div>
    </section>

    <section className="trust-strip">
      <span className="trust-strip-label">A companion for every season</span>
      <div><Sprout size={18} /> Built around your farm</div><div><Headphones size={18} /> Speak in your language</div><div><ShieldCheck size={18} /> Advice with care</div>
    </section>

    <section className="how-section" id="how">
      <div className="section-heading centered">
        <span className="eyebrow">{t("CROP DOCTOR, MADE SIMPLE")}</span>
        <h2>{t("Three simple steps")}<br /><span>{t("to check your crop.")}</span></h2>
        <p>{t("Get a careful first look at visible crop problems. A photo check is a starting point, not a confirmed diagnosis.")}</p>
      </div>
      <div className="steps-grid">
        <Step number="01" icon={<ImagePlus />} title={t("Take a clear crop photo")} text={t("Choose a well-lit photo of the whole plant and the leaves or parts that look unhealthy.")} />
        <Step number="02" icon={<MessageCircle />} title={t("Tell us what you noticed")} text={t("Add an optional note about the crop and when the problem started.")} />
        <Step number="03" icon={<ShieldCheck />} title={t("Review possible causes")} text={t("See visible signs, possible causes, and safe next steps. Confirm concerns with a local agriculture expert.")} />
      </div>
    </section>

    <section className="features-section" id="features">
      <div className="features-copy">
        <span className="eyebrow">YOUR POCKET FARM COMPANION</span>
        <h2>A helping hand for<br />the whole <span>farm.</span></h2>
        <p>From a spot on a leaf to a question about the weather, bring your everyday farming questions to one welcoming place.</p>
        <button className="button button-primary" onClick={() => go("dashboard")}>Explore your farm space <ArrowRight size={16} /></button>
      </div>
      <div className="feature-cards">
        <FeatureCard icon={<MessageCircle />} title="Voice-first assistant" text="Ask in the language that feels like home." color="green" onClick={openAssistant} />
        <FeatureCard icon={<ScanLine />} title="Crop health helper" text="Share a photo to start a guided crop check." color="peach" onClick={() => go("doctor")} />
        <FeatureCard icon={<CloudSun />} title="Weather for your day" text="See local conditions when live data is connected." color="blue" onClick={() => go("weather")} />
        <FeatureCard icon={<Landmark />} title="Scheme information" text="Explore support programmes and verify details with official sources." color="yellow" onClick={() => go("schemes")} />
      </div>
    </section>

    <section className="language-section">
      <div className="language-art"><div className="language-art-circle"><span>नमस्ते</span><span>வணக்கம்</span><span>ਸਤ ਸ੍ਰੀ ਅਕਾਲ</span><span>নমস্কার</span><span>ನಮಸ್ಕಾರ</span></div><div className="language-art-center"><Volume2 size={23} /></div></div>
      <div><span className="eyebrow">YOUR VOICE BELONGS HERE</span><h2>Speak the language<br />of <span>your heart.</span></h2><p>Choose from languages spoken across India. We are building a more natural way to get farming help, one conversation at a time.</p><div className="language-chips">{Object.values(LANGUAGES).map((lang) => <span key={lang.label}>{lang.label}</span>)}</div></div>
    </section>

    <section className="why-section" id="why">
      <div className="why-heading"><span className="eyebrow">WHY KISANVOICE</span><h2>Because farming is hard enough<br />without <span>figuring out the app.</span></h2><p>A useful farm companion should feel simple, speak plainly, and know when to say “please check with an expert.”</p></div>
      <div className="why-points">
        <article><span><Mic size={18} /></span><div><b>Talk instead of typing</b><p>Use your voice and choose a language that feels natural.</p></div></article>
        <article><span><ShieldCheck size={18} /></span><div><b>Careful, honest guidance</b><p>Demo data is labeled. AI guidance is not a diagnosis or guarantee.</p></div></article>
        <article><span><Bookmark size={18} /></span><div><b>Your farm, your notes</b><p>Profile details and conversations stay in your browser.</p></div></article>
        <article><span><CircleHelp size={18} /></span><div><b>Made for real decisions</b><p>Know what is a starting point—and when local expertise matters.</p></div></article>
      </div>
    </section>

    <section className="closing-cta">
      <div className="closing-leaf"><Sprout size={31} /></div><div><span className="eyebrow">YOUR FARM IS READY WHEN YOU ARE</span><h2>Have a question? <span>Let's talk.</span></h2></div>
      <button className="button button-light button-large" onClick={openAssistant}><Mic size={19} /> Talk to KisanVoice <ArrowRight size={17} /></button>
      <div className="closing-decoration">✳</div>
    </section>
    <footer className="landing-footer"><button className="footer-brand" onClick={() => go("home")}><span className="brand-mark"><Sprout size={21} /></span><span className="brand-name">kisan<span>voice</span></span></button><span>Made with care for the people who grow our food.</span><div><a href="#why">About</a><a href="mailto:hello@kisanvoice.in">Contact</a><a href="#privacy" onClick={(event) => { event.preventDefault(); setPrivacyOpen(true); }}>Privacy Policy</a></div><small>© 2026 KisanVoice. For guidance, not a substitute for local experts.</small></footer>
    {privacyOpen && <div className="info-modal-backdrop" onClick={() => setPrivacyOpen(false)}><section className="info-modal" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onClick={(event) => event.stopPropagation()}><button className="icon-button info-modal-close" onClick={() => setPrivacyOpen(false)} aria-label="Close privacy policy"><X size={20} /></button><span className="mini-icon tip"><ShieldCheck size={18} /></span><span className="eyebrow">YOUR INFORMATION, YOUR CHOICE</span><h2 id="privacy-title">Privacy at KisanVoice</h2><p>Your farm profile, saved items, and conversation history are stored in this browser on this device. This prototype does not have user accounts.</p><p>If you request weather, your location is sent to the configured weather provider. If Gemini is configured, your question, crop photo, and farm crop information are sent to Gemini to generate a reply. Do not share information you would not want those providers to process.</p><p>Clear browser storage to remove locally saved information. This prototype is not a substitute for an official privacy notice for a production service.</p><button className="button button-primary" onClick={() => setPrivacyOpen(false)}>I understand <Check size={16} /></button></section></div>}
  </div>;
}

function Step({ number, icon, title, text }: { number: string; icon: React.ReactNode; title: string; text: string }) {
  return <article className="step-card"><div className="step-top"><span className="step-number">{number}</span><span className="step-icon">{icon}</span></div><h3>{title}</h3><p>{text}</p></article>;
}

function FeatureCard({ icon, title, text, color, onClick }: { icon: React.ReactNode; title: string; text: string; color: string; onClick: () => void }) {
  return <button className="feature-card" onClick={onClick}><span className={`feature-icon ${color}`}>{icon}</span><span className="feature-card-title">{title}</span><span className="feature-card-text">{text}</span><ArrowUpRight size={17} className="feature-arrow" /></button>;
}

function Dashboard({ profile, conversations, openAssistant, startConversation, go, openConversation }: {
  profile: FarmerProfile; conversations: Conversation[]; openAssistant: () => void; startConversation: (text?: string) => void;
  go: (page: Page) => void; openConversation: (conversation: Conversation) => void;
}) {
  const t = (text: string) => translate(profile.language, text);
  const [weather, setWeather] = useState<Awaited<ReturnType<typeof getWeather>> | null>(null);
  const [weatherError, setWeatherError] = useState("");
  useEffect(() => {
    if (!profile.location) return;
    getWeather(profile.location).then(setWeather).catch((error: Error) => setWeatherError(error.message));
  }, [profile.location]);
  const firstName = profile.name.trim().split(/\s+/)[0] || "farmer";
  return <div className="dashboard-page">
    <section className="welcome-row">
      <div><div className="eyebrow"><span className="status-dot" /> YOUR FARM, YOUR SPACE</div><h1>Namaste, {firstName}<span className="welcome-sun">✳</span></h1><p>One good question can make all the difference. What’s on your mind today?</p></div>
      <div className="welcome-meta"><span><MapPin size={15} />{profile.location || "Add your location"}</span><span><Sprout size={15} />{profile.crops || "Your crops"}</span></div>
    </section>
    <section className="dashboard-hero">
      <div className="dashboard-hero-copy"><span className="hero-small-label"><span className="pulse-small" /> YOUR FARM COMPANION IS LISTENING</span><h2>Namaste! What would you like to know about your farm today?</h2><p>Ask in your own words. KisanVoice is here to help you think through it.</p>
        <button className="dashboard-mic-button" onClick={openAssistant} aria-label="Talk to KisanVoice"><Mic size={27} fill="currentColor" /><span className="mic-button-ripple" /></button><span className="tap-to-speak">Tap to start a conversation</span>
      </div>
      <div className="dashboard-hero-art"><div className="dashboard-art-sun" /><img src="https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=850&q=82" alt="Green growing crop rows in a farm" /><div className="art-note"><span className="art-note-icon"><Leaf size={17} /></span><span><b>Grow with confidence</b><small>One season at a time</small></span></div><span className="art-star star-one">✳</span><span className="art-star star-two">✳</span></div>
    </section>
    <section className="quick-actions">
      <div className="section-title-row"><div><span className="eyebrow">HERE FOR YOUR EVERYDAY</span><h2>What can we help with?</h2></div><span className="helper-note">Choose a starting point <ArrowRight size={15} /></span></div>
      <div className="action-grid">
        <ActionCard num="01" icon={<MessageCircle />} title="Ask KisanVoice" detail="A farming question on your mind?" tone="action-green" onClick={openAssistant} />
        <ActionCard num="02" icon={<ScanLine />} title={t("Crop doctor")} detail="Share a photo of a plant or leaf." tone="action-peach" onClick={() => go("doctor")} />
        <ActionCard num="03" icon={<CloudSun />} title="Check the weather" detail="See local conditions for your farm." tone="action-blue" onClick={() => go("weather")} />
        <ActionCard num="04" icon={<Landmark />} title={t("Schemes")} detail="Find examples of farming support information." tone="action-yellow" onClick={() => go("schemes")} />
      </div>
    </section>
    <div className="dashboard-columns">
      <section className="content-card weather-card">
        <div className="card-heading"><span><span className="mini-icon sky"><CloudSun size={18} /></span> Weather for your farm</span><button className="text-button" onClick={() => go("weather")}>See forecast <ArrowRight size={14} /></button></div>
        {weatherError ? <p className="inline-error">{weatherError}</p> : weather ? <div className="weather-preview">
          <div><span className="weather-location"><MapPin size={14} />{weather.location}</span>{weather.demo ? <strong className="weather-unavailable">Live weather not connected</strong> : <strong className="weather-temp">{Math.round(weather.temperature ?? 0)}° <span>{weather.description}</span></strong>}</div>
          <div className="weather-preview-icon"><Sun size={34} /></div>
          <span className={`data-label ${weather.demo ? "demo-label" : "live-label"}`}>{weather.demo ? "DEMO · NO LIVE DATA" : "LIVE WEATHER"}</span>
        </div> : <div className="weather-preview no-location"><span><MapPin size={17} />Add your village or city in Farm profile for local weather.</span><button className="text-button" onClick={() => go("profile")}>Add location <ArrowRight size={14} /></button></div>}
      </section>
      <section className="content-card tip-card"><div className="card-heading"><span><span className="mini-icon tip"><Leaf size={18} /></span> A little farming wisdom</span><span className="tip-day">TODAY’S THOUGHT</span></div><div className="tip-content"><div className="quote-mark">“</div><p>Before you act on a crop problem, look at the whole plant, check the soil, and note what has changed recently.</p><span>Start with observation. Ask a local expert when unsure.</span></div><div className="tip-bottom"><span><Sprout size={16} /> A gentle reminder</span><span>NOT A LIVE ALERT</span></div></section>
    </div>
    <section className="content-card recent-card">
      <div className="card-heading"><span><span className="mini-icon history-icon"><History size={18} /></span> Recent conversations</span><button className="text-button" onClick={() => go("history")}>View all <ArrowRight size={14} /></button></div>
      {conversations.length ? <div className="recent-list">{conversations.slice(0, 3).map((conversation) => <button key={conversation.id} className="recent-item" onClick={() => openConversation(conversation)}><span className="recent-bubble"><MessageCircle size={18} /></span><span className="recent-copy"><b>{conversation.title}</b><small>{conversation.messages.length} messages · {fmtTime(conversation.updatedAt)}</small></span><ChevronRight size={17} /></button>)}</div> : <div className="empty-recent"><span className="empty-sprout"><Sprout size={20} /></span><span><b>Your conversations will live here.</b><small>Start with a question about your farm.</small></span><button className="button button-outline button-small" onClick={() => startConversation()}>Ask your first question <ArrowRight size={14} /></button></div>}
    </section>
    <div className="dashboard-shortcuts"><button onClick={() => go("schemes")}><Landmark size={17} /><span>Explore government scheme information</span><ArrowRight size={14} /></button><button onClick={() => go("profile")}><Settings2 size={17} /><span>Personalise your farm profile</span><ArrowRight size={14} /></button></div>
  </div>;
}

function ActionCard({ num, icon, title, detail, tone, onClick }: { num: string; icon: React.ReactNode; title: string; detail: string; tone: string; onClick: () => void }) {
  return <button className="action-card" onClick={onClick}><div className="action-card-top"><span className={`action-icon ${tone}`}>{icon}</span><span className="action-number">{num}</span></div><h3>{title}</h3><p>{detail}</p><span className="action-go"><ArrowRight size={16} /></span></button>;
}

function Assistant({ conversation, conversations, profile, setProfile, setConversations, setSelectedConversation, startConversation, toast, toastError }: {
  conversation?: Conversation; conversations: Conversation[]; profile: FarmerProfile; setProfile: React.Dispatch<React.SetStateAction<FarmerProfile>>; setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>;
  setSelectedConversation: (id: string | null) => void; startConversation: (text?: string) => void;
  toast: (message: string) => void; toastError: (message: string) => void;
}) {
  const t = (text: string) => translate(profile.language, text);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [image, setImage] = useState<{ file: File; url: string; data: string } | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const active = conversation;
  const messages = active?.messages || [];
  const lang = LANGUAGES[profile.language]?.speechCode || "hi-IN";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);
  useEffect(() => () => {
    recognitionRef.current?.stop();
    stopSpeech();
  }, []);

  const updateConversation = (id: string, updater: (item: Conversation) => Conversation) => {
    setConversations((items) => items.map((item) => item.id === id ? updater(item) : item));
  };
  const submit = async (inputText = draft) => {
    const text = inputText.trim();
    if ((!text && !image) || sending) return;
    let activeConversation = active;
    if (!activeConversation) {
      const now = new Date().toISOString();
      activeConversation = { id: newId(), title: text.slice(0, 48) || "Crop photo question", updatedAt: now, messages: [] };
      setConversations((items) => [activeConversation!, ...items]);
      setSelectedConversation(activeConversation.id);
    }
    const userMessage: ChatMessage = {
      id: newId(), role: "user", text: text || "Please help me understand what may be happening with this crop.",
      createdAt: new Date().toISOString(), imageUrl: image?.url,
    };
    const apiHistory = [...activeConversation.messages, userMessage].map(({ role, text: messageText }) => ({ role, text: messageText }));
    updateConversation(activeConversation.id, (item) => ({ ...item, title: item.messages.length <= 1 ? userMessage.text.slice(0, 48) : item.title, updatedAt: userMessage.createdAt, messages: [...item.messages, userMessage] }));
    setDraft("");
    setSending(true);
    try {
      const reply = await askAssistant({
        messages: apiHistory,
        language: LANGUAGES[profile.language]?.label || "English",
        mode: image ? "crop" : "chat",
        image: image ? { mimeType: image.file.type, data: image.data } : undefined,
      });
      const assistantMessage: ChatMessage = { id: newId(), role: "assistant", text: reply.text, createdAt: new Date().toISOString(), demo: reply.demo, language: profile.language };
      updateConversation(activeConversation.id, (item) => ({ ...item, updatedAt: assistantMessage.createdAt, messages: [...item.messages, assistantMessage] }));
      setImage(null);
    } catch (error) {
      setDraft(text);
      updateConversation(activeConversation.id, (item) => ({
        ...item,
        title: item.messages.length <= 2 ? "New conversation" : item.title,
        messages: item.messages.filter((message) => message.id !== userMessage.id),
      }));
      toastError(error instanceof Error ? error.message : "Could not get a reply. Your question is still here—please try again.");
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };
  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      toast("Voice input is not available in this browser. You can type or use a supported browser.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      setDraft((current) => transcript || current);
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== "no-speech" && event.error !== "aborted") toast(`Voice input: ${event.error}. Please try again.`);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
      setSpeechSupported(true);
    } catch {
      setListening(false);
      toast("Microphone could not start. Check browser permission and try again.");
    }
  };
  const chooseImage = (file?: File) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      toast("Choose a JPG, PNG, or WebP photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast("Please choose a photo smaller than 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      setImage({ file, url: result, data: result.split(",")[1] || "" });
    };
    reader.onerror = () => toast("The photo could not be read. Please choose another one.");
    reader.readAsDataURL(file);
  };
  const speak = (message: ChatMessage) => {
    if (speakingId === message.id) {
      stopSpeech();
      setSpeakingId(null);
      return;
    }
    const speechLanguage = LANGUAGES[message.language || profile.language]?.speechCode || lang;
    const started = speakText(
      message.text,
      speechLanguage,
      () => setSpeakingId(null),
      () => { setSpeakingId(null); toast("Could not play this response. Check that your browser has a voice for the selected language."); },
    );
    if (!started) {
      toast("Audio playback is not available in this browser.");
      return;
    }
    setSpeakingId(message.id);
  };
  const changeLanguage = (language: string) => {
    const nextProfile = { ...profile, language };
    setProfile(nextProfile);
    saveProfile(nextProfile);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
    stopSpeech();
    setSpeakingId(null);
  };
  const startNew = () => { startConversation(); setDraft(""); };
  const filtered = conversations.filter((item) => item.title.toLowerCase().includes(search.toLowerCase()));

  return <div className="assistant-page">
    <aside className="assistant-history">
      <div className="assistant-history-head"><div><span className="eyebrow">{t("YOUR CONVERSATIONS")}</span><h2>{t("Talks with KisanVoice")}</h2></div><button className="icon-button" onClick={startNew} aria-label={t("New conversation")}><Plus size={19} /></button></div>
      <label className="conversation-search"><Search size={16} /><input placeholder={t("Find a conversation")} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("Find a conversation")} /></label>
      <button className="new-chat-button" onClick={startNew}><Plus size={17} /> {t("Start a new conversation")}</button>
      <div className="conversation-list">{filtered.length ? filtered.slice(0, 12).map((item) => <button key={item.id} className={`conversation-row ${item.id === active?.id ? "current" : ""}`} onClick={() => setSelectedConversation(item.id)}><span className="conversation-icon"><MessageCircle size={17} /></span><span><b>{item.title}</b><small>{fmtTime(item.updatedAt)}</small></span></button>) : <p className="empty-search">{t("No conversations found.")}</p>}</div>
      <div className="assistant-note"><span><ShieldCheck size={17} /></span><p>Your conversations are saved on this device. Share only information you are comfortable with.</p></div>
    </aside>
    <section className="chat-panel">
      <div className="chat-header"><div className="chat-presence"><div className="chat-avatar"><Sprout size={20} /></div><div><b>KisanVoice</b><span><span className="status-dot" /> Here to help with your farm</span></div></div><label className="chat-language"><Volume2 size={15} /><span className="sr-only">Answer language</span><select value={profile.language} onChange={(event) => changeLanguage(event.target.value)} aria-label="Choose answer language">{Object.entries(LANGUAGES).map(([code, language]) => <option key={code} value={code}>{language.label}</option>)}</select><ChevronDown size={13} /></label></div>
      <div className="chat-messages" aria-live="polite" aria-relevant="additions text">
        {messages.length === 0 && <div className="chat-welcome">
          <span className="chat-welcome-icon"><Sprout size={25} /></span><span className="eyebrow">{t("YOUR FARM COMPANION")}</span><h1>{t("Every good season starts with a question.")}</h1><p>{t("What's happening in your field today? Talk, type, or share a crop photo.")}</p>
          <div className="suggestion-chips">{["Yellow spots on my leaves", "When should I water my crop?", "What should I check this week?"].map((item) => <button key={item} onClick={() => { setDraft(item); inputRef.current?.focus(); }}>{item}<ArrowUpRight size={14} /></button>)}</div>
        </div>}
        {messages.map((message) => <article key={message.id} className={`message-row ${message.role === "user" ? "from-user" : "from-assistant"}`}>
          {message.role === "assistant" && <span className="message-avatar"><Sprout size={16} /></span>}
          <div className="message-content"><div className={`message-bubble ${message.role === "user" ? "user-bubble" : "assistant-bubble"}`}>
            {message.imageUrl && <img className="message-image" src={message.imageUrl} alt="Uploaded crop for discussion" />}
            <p>{message.text}</p>
            {message.demo && <div className="message-demo-note"><CircleHelp size={13} /> {t("Demo response · add an AI key for personalized answers")}</div>}
          </div><div className="message-meta"><span>{message.role === "assistant" ? "KisanVoice" : t("You")} · {new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>{message.role === "assistant" && <button className="message-audio" onClick={() => speak(message)} aria-label={speakingId === message.id ? t("Stop speaking") : `${t("Listen to answer in")} ${LANGUAGES[message.language || profile.language]?.label || "English"}`}><Volume2 size={15} />{speakingId === message.id ? t("Stop") : t("Listen")}</button>}</div></div>
        </article>)}
        {sending && <div className="message-row from-assistant"><span className="message-avatar"><Sprout size={16} /></span><div className="typing-indicator"><span /><span /><span /><small>KisanVoice is thinking…</small></div></div>}
        <div ref={bottomRef} />
      </div>
      <div className="chat-composer-wrap">
        <div className={`chat-composer ${listening ? "is-listening" : ""}`}>
          {image && <div className="image-preview"><img src={image.url} alt="Selected crop preview" /><span>{image.file.name}</span><button onClick={() => setImage(null)} aria-label="Remove photo"><X size={15} /></button></div>}
          {listening && <div className="listening-indicator"><span className="voice-bars"><i /><i /><i /><i /><i /></span>Listening in {LANGUAGES[profile.language]?.label}… speak now</div>}
          <textarea ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void submit(); } }} placeholder={t("Ask about your crop, soil, or farm…")} rows={2} aria-label={t("Type your farming question")} />
          <div className="composer-tools">
            <div className="composer-left"><button className={`icon-button composer-mic ${listening ? "recording" : ""}`} onClick={toggleListening} aria-label={listening ? t("Stop voice input") : t("Speak your question")}><span className="sr-only">{speechSupported ? t("Speak") : t("Voice unavailable")}</span>{listening ? <MicOff size={19} /> : <Mic size={19} />}</button><span className="composer-hint">{listening ? t("Tap to stop") : t("Speak or type in your language")}</span><button className="icon-button attach-button" onClick={() => fileRef.current?.click()} aria-label={t("Attach crop photo")}><ImagePlus size={18} /></button><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { chooseImage(e.target.files?.[0]); e.currentTarget.value = ""; }} /></div>
            <button className="send-button" onClick={() => void submit()} disabled={sending || (!draft.trim() && !image)} aria-label={t("Send message")}><Send size={17} /><span>{t("Send")}</span></button>
          </div>
        </div>
        <p className="composer-disclaimer"><ShieldCheck size={13} /> AI can make mistakes. Please confirm important decisions with a local agriculture expert.</p>
      </div>
    </section>
  </div>;
}

type SpeechRecognitionInstance = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null; start: () => void; stop: () => void;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<{ 0: { transcript: string } }>;
};
type SpeechRecognitionErrorEventLike = { error: string };

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

function CropDoctor({ profile, toast, toastError }: { profile: FarmerProfile; toast: (message: string) => void; toastError: (message: string) => void }) {
  const t = (text: string) => translate(profile.language, text);
  const [image, setImage] = useState<{ file: File; url: string; data: string } | null>(null);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState("");
  const [demo, setDemo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  useEffect(() => () => stopSpeech(), []);
  const speakResult = () => {
    if (speaking) {
      stopSpeech();
      setSpeaking(false);
      return;
    }
    const started = speakText(
      result,
      LANGUAGES[profile.language]?.speechCode || "en-IN",
      () => setSpeaking(false),
      () => { setSpeaking(false); toast("Could not play this response. Check that your browser has a voice for the selected language."); },
    );
    if (!started) {
      toast("Audio playback is not available in this browser.");
      return;
    }
    setSpeaking(true);
  };
  const choosePhoto = (file?: File) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast("Choose a JPG, PNG, or WebP photo.");
    if (file.size > 5 * 1024 * 1024) return toast("Choose a photo smaller than 5 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      setImage({ file, url: dataUrl, data: dataUrl.split(",")[1] || "" });
      setResult("");
    };
    reader.onerror = () => toast("The photo could not be read. Please choose another one.");
    reader.readAsDataURL(file);
  };
  const diagnose = async () => {
    if (!image) return toast("Add a crop photo first.");
    setLoading(true);
    setResult("");
    try {
      const reply = await askAssistant({
        messages: [{
          role: "user",
          text: [
            profile.crops.trim() ? `Farmer-reported crop: ${profile.crops.trim().slice(0, 200)}` : "",
            `Farmer's symptom note (optional): ${question.trim() || "None provided."}`,
          ].filter(Boolean).join("\n"),
        }],
        language: LANGUAGES[profile.language]?.label || "English",
        mode: "crop",
        image: { mimeType: image.file.type, data: image.data },
      });
      setResult(reply.text);
      setDemo(reply.demo);
    } catch (error) {
      toastError(error instanceof Error ? error.message : "Crop check failed. Your photo is still here—please try again.");
    } finally { setLoading(false); }
  };
  const voiceInput = () => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return toast("Voice input is not available in this browser.");
    const recognition = new Recognition();
    recognition.lang = LANGUAGES[profile.language]?.speechCode || "hi-IN";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) transcript += event.results[i][0].transcript;
      setQuestion(transcript);
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== "no-speech" && event.error !== "aborted") toast(`Voice input: ${event.error}. Please try again.`);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); } catch { setListening(false); toast("Microphone could not start. Check browser permission."); }
  };
  return <div className="tool-page crop-doctor-page">
    <PageIntro eyebrow="A CLOSER LOOK AT YOUR CROP" title={<>Let's look at what's<br /><span>happening in your field.</span></>} text="Share a crop photo to check for possible visible disease. KisanVoice will return the likely condition and brief precautions. Other images are marked as unrelated; photo checks cannot confirm a diagnosis." />
    <div className="doctor-layout">
      <section className="doctor-upload-card">
        <div className="doctor-step-heading"><span className="step-count">01</span><div><h2>Take or choose a photo</h2><p>Good light helps. Show the whole plant and any affected leaves.</p></div></div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { choosePhoto(e.target.files?.[0]); e.currentTarget.value = ""; }} />
        {image ? <div className="doctor-photo-preview"><img src={image.url} alt={t("Selected crop")} /><button className="photo-remove" onClick={() => { setImage(null); setResult(""); }} aria-label={t("Remove photo")}><X size={18} /></button><span><Check size={14} /> {image.file.name}</span></div> : <button className="doctor-dropzone" onClick={() => fileRef.current?.click()}><span className="upload-sprout"><ImagePlus size={25} /></span><b>{t("Add a crop photo")}</b><small>{t("Take a picture or choose from your gallery")}</small><span className="accepted-formats">JPG, PNG or WebP · Up to 5 MB</span></button>}
        <div className="doctor-tip"><span><Sun size={17} /></span><p><b>Photo tip</b> Photograph in natural daylight. Include both healthy and affected parts if you can.</p></div>
      </section>
      <section className="doctor-question-card">
        <div className="doctor-step-heading"><span className="step-count">02</span><div><h2>{t("What have you noticed?")}</h2><p>{t("A short crop symptom note is optional. The photo is checked for crop disease only.")}</p></div></div>
        <label className="field-label" htmlFor="crop-question">{t("Your note")} <span>{t("OPTIONAL")}</span></label>
        <div className="doctor-question-input"><textarea id="crop-question" value={question} onChange={(e) => setQuestion(e.target.value)} rows={4} placeholder={t("For example: The lower leaves started turning yellow after the last rain…")} /><button className={`icon-button input-mic ${listening ? "recording" : ""}`} onClick={voiceInput} aria-label={listening ? t("Listening") : t("Speak a note")}><Mic size={18} /></button></div>
        <div className="doctor-context"><span><MapPin size={15} />{profile.location || "Location not added"}</span><span><Wheat size={15} />{profile.crops || "Crop not added"}</span><button onClick={() => toast("Update your location and crops in My farm profile.")}>Edit farm details</button></div>
        <button className="button button-primary doctor-submit" onClick={() => void diagnose()} disabled={!image || loading}>{loading ? <><LoaderCircle className="spin" size={18} /> {t("Taking a look…")}</> : <><Sprout size={18} /> {t("Start a crop check")} <ArrowRight size={17} /></>}</button>
      </section>
    </div>
    {result && <section className="doctor-result"><div className="result-heading"><span className="mini-icon tip"><Sprout size={18} /></span><div><span className="eyebrow">{demo ? "DEMO GUIDANCE" : "AI-GUIDED CROP CHECK"}</span><h2>A careful first look</h2></div><span className={demo ? "data-label demo-label" : "data-label live-label"}>{demo ? "NOT A DIAGNOSIS" : "AI ASSISTED"}</span><button className="message-audio" onClick={speakResult} aria-label={speaking ? "Stop speaking" : `Listen to crop check in ${LANGUAGES[profile.language]?.label || "Hindi"}`}><Volume2 size={15} />{speaking ? "Stop" : "Listen"}</button></div><p>{result}</p><div className="result-footer"><ShieldCheck size={16} /> This is not a confirmed diagnosis. Check with your local agriculture officer or Krishi Vigyan Kendra before treatment.</div></section>}
    <div className="doctor-safety"><ShieldCheck size={18} /><p><b>A note on crop disease checks</b><br />A photo cannot confirm a disease. The result is limited to a possible condition and precautions; do not apply pesticides or other treatments based only on AI. Confirm with a local agriculture expert and follow product label directions.</p></div>
  </div>;
}

function PageIntro({ eyebrow, title, text, action }: { eyebrow: string; title: React.ReactNode; text: string; action?: React.ReactNode }) {
  return <div className="page-intro"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div>{action}</div>;
}

function WeatherPage({ profile, setProfile }: { profile: FarmerProfile; setProfile: React.Dispatch<React.SetStateAction<FarmerProfile>> }) {
  const [city, setCity] = useState(profile.location);
  const [weather, setWeather] = useState<Awaited<ReturnType<typeof getWeather>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const loadWeather = async (location = city) => {
    if (!location.trim()) return setError("Enter your village or city to check weather.");
    setLoading(true); setError("");
    try {
      const data = await getWeather(location.trim());
      setWeather(data);
      const next = { ...profile, location: location.trim() };
      setProfile(next);
      saveProfile(next);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Weather could not be loaded.");
    } finally { setLoading(false); }
  };
  useEffect(() => { if (profile.location) void loadWeather(profile.location); }, []);
  return <div className="tool-page weather-page">
    <PageIntro eyebrow="PLAN THE DAY, GENTLY" title={<>Weather for<br /><span>your farm.</span></>} text="Local weather can help you plan field work. Live conditions are shown only when a weather service is connected." />
    <form className="location-search-form" onSubmit={(e) => { e.preventDefault(); void loadWeather(); }}><MapPin size={19} /><input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Enter your village or city" aria-label="Village or city" /><button type="submit" className="button button-primary" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17} /> : <Search size={17} />} Check weather</button></form>
    {error && <div className="error-banner" role="alert">{error}</div>}
    {weather && <div className="weather-data-card">
      <div className="weather-data-head"><div><span className="eyebrow">{weather.demo ? "SAMPLE VIEW" : "CURRENT CONDITIONS"}</span><h2><MapPin size={18} />{weather.location}</h2></div><span className={`data-label ${weather.demo ? "demo-label" : "live-label"}`}>{weather.demo ? "DEMO · NOT LIVE" : "LIVE WEATHER"}</span></div>
      {weather.demo ? <div className="weather-unavailable-panel"><CloudSun size={38} /><div><h3>Live weather is not connected yet</h3><p>{weather.note}</p></div></div> : <><div className="weather-current"><div><span className="temperature-large">{Math.round(weather.temperature ?? 0)}°</span><p>{weather.description}</p></div><div className="weather-condition-icon"><CloudSun size={54} /></div></div><div className="weather-metrics"><Metric icon={<Droplets />} label="Humidity" value={`${weather.humidity ?? "—"}%`} /><Metric icon={<Wind />} label="Wind speed" value={`${weather.windSpeed ?? "—"} m/s`} /><Metric icon={<MapPin />} label="Location" value={weather.location} /></div></>}
      <div className="weather-note"><CircleHelp size={17} /><span>Weather may change quickly. Check local forecasts before making important farm decisions.</span></div>
    </div>}
    <div className="weather-planning-card"><span className="planning-icon"><Sprout size={19} /></span><div><b>A gentle planning reminder</b><p>For rainfall, frost, or heat alerts, confirm with your local weather office or IMD forecast before changing irrigation or spraying plans.</p></div></div>
  </div>;
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) { return <div className="weather-metric"><span>{icon}</span><small>{label}</small><b>{value}</b></div>; }

function SchemesPage({ language, saved, toggleSave }: { language: string; saved: string[]; toggleSave: (id: string) => void }) {
  const t = (text: string) => translate(language, text);
  const [schemes, setSchemes] = useState<Awaited<ReturnType<typeof getSchemes>> | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => { getSchemes().then(setSchemes).catch((requestError: Error) => setError(requestError.message)); }, []);
  const filtered = useMemo(() => schemes?.schemes.filter((scheme) => `${scheme.name} ${scheme.category} ${scheme.description}`.toLowerCase().includes(query.toLowerCase())) || [], [schemes, query]);
  const savedSchemes = schemes?.schemes.filter((scheme) => saved.includes(scheme.id)) || [];
  return <div className="tool-page schemes-page">
    <PageIntro eyebrow={t("A PLACE TO START EXPLORING")} title={<>{t("Support for")}<br /><span>{t("your farming journey.")}</span></>} text={t("Discover examples of agricultural support programmes, then verify every detail through official government sources.")} />
    <div className="schemes-notice"><span><ShieldCheck size={20} /></span><div><b>Information for discovery only</b><p>{schemes?.note || "No eligibility is implied. KisanVoice does not assess or confirm eligibility. Please verify details on official portals or with your local agriculture office."}</p></div></div>
    {savedSchemes.length > 0 && <section className="saved-information"><div className="saved-information-heading"><span className="mini-icon tip"><Bookmark size={17} /></span><div><span className="eyebrow">KEPT CLOSE AT HAND</span><h2>Your saved scheme information</h2></div></div><div className="saved-chip-list">{savedSchemes.map((scheme) => <button key={scheme.id} onClick={() => toggleSave(scheme.id)}><Landmark size={15} /><span>{scheme.name}</span><span>{scheme.category}</span><X size={14} /></button>)}</div></section>}
    <label className="scheme-search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by scheme or support type" aria-label="Search schemes" /></label>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <div className="schemes-grid">{filtered.map((scheme, i) => <article className="scheme-card" key={scheme.id}><div className="scheme-card-top"><span className={`scheme-symbol scheme-color-${i % 4}`}><Landmark size={21} /></span><button className={`save-row-button ${saved.includes(scheme.id) ? "saved" : ""}`} onClick={() => toggleSave(scheme.id)} aria-label={saved.includes(scheme.id) ? "Unsave scheme" : "Save scheme"}><Bookmark size={18} fill={saved.includes(scheme.id) ? "currentColor" : "none"} /></button></div><span className="scheme-category">{scheme.category}</span><h2>{scheme.name}</h2><p>{scheme.description}</p><a href="https://www.myscheme.gov.in/" target="_blank" rel="noreferrer">Check official information <ArrowUpRight size={15} /></a></article>)}</div>
    {!schemes && !error && <div className="loading-state"><LoaderCircle className="spin" /> Loading information…</div>}
    {schemes?.demo && <div className="schemes-source"><FileText size={16} /> Illustrative examples only · Last reviewed: Not connected to a live scheme service</div>}
  </div>;
}

function ProfilePage({ profile, setProfile, toast }: { profile: FarmerProfile; setProfile: React.Dispatch<React.SetStateAction<FarmerProfile>>; toast: (message: string) => void }) {
  const t = (text: string) => translate(profile.language, text);
  const [form, setForm] = useState(profile);
  const [saved, setSaved] = useState(false);
  useEffect(() => setForm(profile), [profile]);
  const update = (key: keyof FarmerProfile, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    saveProfile(form);
    setProfile(form);
    setSaved(true);
    toast("Your farm profile is saved on this device.");
    window.setTimeout(() => setSaved(false), 2500);
  };
  return <div className="tool-page profile-page">
    <PageIntro eyebrow="MAKE THIS SPACE YOURS" title={<>A little about<br /><span>your farm.</span></>} text="Add a few details so your conversations feel more relevant. Your profile stays on this device." />
    <div className="profile-layout"><form className="profile-form-card" onSubmit={save}>
      <div className="profile-section-heading"><span className="profile-section-icon"><Sprout size={20} /></span><div><h2>Your farming profile</h2><p>Share only what you are comfortable sharing.</p></div></div>
      <label className="profile-field"><span>{t("Your name")}</span><input value={form.name} onChange={(e) => update("name", e.target.value)} placeholder={t("How should we greet you?")} autoComplete="name" /></label>
      <label className="profile-field"><span>{t("Village, town, or district")}</span><div className="field-with-icon"><MapPin size={17} /><input value={form.location} onChange={(e) => update("location", e.target.value)} placeholder={t("For example: Nashik, Maharashtra")} /></div></label>
      <label className="profile-field"><span>{t("Preferred language")}</span><select value={form.language} onChange={(e) => update("language", e.target.value)}>{Object.entries(LANGUAGES).map(([code, lang]) => <option key={code} value={code}>{lang.label}{code === "en" ? "" : ` · ${lang.speechCode}`}</option>)}</select><small>{t("Voice recognition support varies by browser and language.")}</small></label>
      <div className="profile-fields-row"><label className="profile-field"><span>{t("Farm size")} <small>{t("OPTIONAL")}</small></span><input value={form.farmSize} onChange={(e) => update("farmSize", e.target.value)} placeholder="e.g. 2 acres" /></label><label className="profile-field"><span>{t("Main crops")} <small>{t("OPTIONAL")}</small></span><input value={form.crops} onChange={(e) => update("crops", e.target.value)} placeholder="e.g. wheat, cotton" /></label></div>
      <div className="profile-privacy-note"><ShieldCheck size={17} /><span>Your profile is stored in this browser only. If you request weather, your location is sent to the configured weather provider. Other profile details are not sent unless you include them in a conversation.</span></div>
      <button className="button button-primary profile-save" type="submit">{saved ? <Check size={17} /> : <Bookmark size={17} />}{saved ? "Saved" : "Save my farm details"}</button>
    </form><aside className="profile-side-note"><div className="profile-side-art"><div className="profile-sun" /><Sprout size={45} /></div><span className="eyebrow">A MORE PERSONAL COMPANION</span><h3>Small details can make advice feel closer to home.</h3><p>Your location and crops can help you ask more useful questions. KisanVoice won't assume what grows on your farm.</p><button className="text-button" onClick={() => { setProfile(DEFAULT_PROFILE); setForm(DEFAULT_PROFILE); saveProfile(DEFAULT_PROFILE); toast("Profile cleared from this device."); }}>Clear my saved details <ArrowRight size={14} /></button></aside></div>
  </div>;
}

function HistoryPage({ language, conversations, openConversation, removeConversation }: { language: string; conversations: Conversation[]; openConversation: (conversation: Conversation) => void; removeConversation: (id: string) => void }) {
  const t = (text: string) => translate(language, text);
  const [query, setQuery] = useState("");
  const filtered = conversations.filter((item) => item.title.toLowerCase().includes(query.toLowerCase()));
  return <div className="tool-page history-page">
    <PageIntro eyebrow="YOUR QUESTIONS, ALL IN ONE PLACE" title={<>A little history<br />for the <span>road ahead.</span></>} text="Pick up where you left off. Your conversations are saved on this device." />
    <label className="history-search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Find a conversation")} aria-label={t("Find a conversation")} /></label>
    {filtered.length ? <div className="history-list">{filtered.map((item) => <article className="history-card" key={item.id}><button className="history-card-main" onClick={() => openConversation(item)}><span className="history-card-icon"><MessageCircle size={20} /></span><span className="history-card-copy"><b>{item.title}</b><small>{item.messages.length} messages · {fmtTime(item.updatedAt)}</small><span>{item.messages.find((message) => message.role === "assistant")?.text.slice(0, 125) || "Continue your conversation"}{(item.messages.find((message) => message.role === "assistant")?.text.length || 0) > 125 ? "…" : ""}</span></span><ArrowRight size={17} /></button><button className="history-delete" onClick={() => removeConversation(item.id)} aria-label={`Delete ${item.title}`}><X size={17} /></button></article>)}</div> : <div className="history-empty"><span className="empty-sprout"><History size={21} /></span><h2>{query ? "No matching conversations" : "Your story starts with a question."}</h2><p>{query ? "Try another search." : "When you talk with KisanVoice, your conversations will be kept here on this device."}</p></div>}
    <div className="history-local-note"><ShieldCheck size={16} /> Stored locally in this browser · Clearing browser storage will remove history</div>
  </div>;
}

export default App;
