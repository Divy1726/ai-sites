import { useCallback, useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Instagram,
  Mail,
  Menu,
  MoveHorizontal,
  X,
} from "lucide-react";
import { REGNANT_IMAGES as IMG } from "./regnant-images.js";
import { FILTERS, PROJECTS, TESTIMONIALS } from "./projects.js";
import { getLenis, scrollTopInstant } from "../lenis";
import "./Regnant.css";

/* ------------------------------------------------------------------ */
/* REGNANT-only motion language (nothing imported from ../fx/).        */
/* Signature effects, all written fresh in this file:                  */
/*  1. Blueprint -> Render wipe: hero image starts as a blue-tinted    */
/*     blueprint (CSS filter + grid overlay) and wipes to full colour  */
/*     as the hero scrolls away, with a gold scan line + live %.       */
/*  2. Clay / Final compare slider: draggable divider on the featured  */
/*     project, same image, clay filter vs full render.                */
/*  3. Gold render-progress line under the nav, drawn by page scroll.  */
/*  4. Project cards tilt toward the cursor with a gold edge-light     */
/*     that follows the pointer (fresh implementation).                */
/* ------------------------------------------------------------------ */

const GOLD = "#d4af37";

/* ---------- section heading with a gold rule that draws on entry --- */
function SectionHead({ kicker, title, sub }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <div className="rg-section-head" ref={ref}>
      {kicker && <p className="rg-kicker">{kicker}</p>}
      <h2 className="rg-section-title">{title}</h2>
      <motion.span
        className="rg-gold-rule"
        initial={{ scaleX: 0 }}
        animate={inView ? { scaleX: 1 } : { scaleX: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
      {sub && <p className="rg-section-sub">{sub}</p>}
    </div>
  );
}

/* ---------- count-up stat (fresh rAF-free animate) ------------------ */
function Stat({ target, suffix, label }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return undefined;
    const controls = animate(0, target, {
      duration: 1.8,
      ease: "easeOut",
      onUpdate: (v) => setVal(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, target]);
  return (
    <div className="rg-stat" ref={ref}>
      <span className="rg-stat-num" data-testid="stat-num">
        {val}
        {suffix}
      </span>
      <span className="rg-stat-label">{label}</span>
    </div>
  );
}

/* ---------- project card: fresh tilt + gold edge-light --------------- */
function ProjectCard({ project, onOpen, index }) {
  const ref = useRef(null);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(my, [0, 1], [6, -6]), {
    stiffness: 260,
    damping: 22,
  });
  const rotateY = useSpring(useTransform(mx, [0, 1], [-7, 7]), {
    stiffness: 260,
    damping: 22,
  });
  const lightX = useTransform(mx, (v) => `${Math.round(v * 100)}%`);
  const lightY = useTransform(my, (v) => `${Math.round(v * 100)}%`);
  const edgeLight = useMotionTemplate`radial-gradient(260px circle at ${lightX} ${lightY}, rgba(212,175,55,0.32), transparent 72%)`;

  function handleMove(e) {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    mx.set((e.clientX - rect.left) / rect.width);
    my.set((e.clientY - rect.top) / rect.height);
  }
  function handleLeave() {
    mx.set(0.5);
    my.set(0.5);
  }

  return (
    <motion.article
      ref={ref}
      className="rg-card"
      data-testid="project-card"
      data-title={project.title}
      style={{ rotateX, rotateY, transformPerspective: 1100 }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={() => onOpen(project)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(project);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Open ${project.title}`}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.6, delay: (index % 4) * 0.07, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="rg-card-imgwrap">
        <img src={IMG[project.cover]} alt={project.title} loading="lazy" />
        <motion.span className="rg-edge-light" style={{ background: edgeLight }} />
        <span className="rg-card-year">{project.year}</span>
      </span>
      <span className="rg-card-body">
        <span className="rg-card-title">{project.title}</span>
        <span className="rg-card-desc">{project.short}</span>
        <span className="rg-card-meta">
          <span>
            Client<b>{project.client}</b>
          </span>
          <span>
            Type<b>{project.type}</b>
          </span>
          <span>
            Location<b>{project.location}</b>
          </span>
          <span>
            Year<b>{project.year}</b>
          </span>
        </span>
        <span className="rg-card-tags">
          {project.tags.map((t) => (
            <span className="rg-tag" key={t}>
              {t}
            </span>
          ))}
        </span>
        <span className="rg-card-open">
          View Details <ArrowUpRight size={15} />
        </span>
      </span>
    </motion.article>
  );
}

/* ---------- Clay / Final compare slider (draggable divider) --------- */
function CompareSlider() {
  const ref = useRef(null);
  const [pos, setPos] = useState(0.5);
  const dragging = useRef(false);

  const update = useCallback((clientX) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const frac = (clientX - rect.left) / rect.width;
    setPos(Math.min(0.96, Math.max(0.04, frac)));
  }, []);

  useEffect(() => {
    const move = (e) => {
      if (dragging.current) update(e.clientX);
    };
    const up = () => {
      dragging.current = false;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [update]);

  return (
    <div
      className="rg-compare"
      ref={ref}
      data-testid="compare-slider"
      onPointerDown={(e) => {
        dragging.current = true;
        update(e.clientX);
      }}
      role="slider"
      aria-label="Compare clay render with final render"
      aria-valuenow={Math.round(pos * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") setPos((p) => Math.max(0.04, p - 0.05));
        if (e.key === "ArrowRight") setPos((p) => Math.min(0.96, p + 0.05));
      }}
    >
      <img className="rg-compare-final" src={IMG.exterior} alt="Crestline Villa final render" draggable={false} />
      <div
        className="rg-compare-clay"
        style={{ clipPath: `inset(0 ${100 - pos * 100}% 0 0)` }}
      >
        <img src={IMG.exterior} alt="" draggable={false} aria-hidden="true" />
        <span className="rg-compare-grid" aria-hidden="true" />
      </div>
      <div className="rg-compare-handle" style={{ left: `${pos * 100}%` }}>
        <span className="rg-compare-knob">
          <MoveHorizontal size={18} />
        </span>
      </div>
      <span className="rg-compare-label rg-compare-label-left">Clay</span>
      <span className="rg-compare-label rg-compare-label-right">Final</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

const SERVICES = [
  {
    num: "01",
    title: "Interior Visualization",
    desc: "Photorealistic rendering for residential and commercial interiors.",
  },
  {
    num: "02",
    title: "Exterior Rendering",
    desc: "Stunning architectural visualization for buildings and landscapes.",
  },
  {
    num: "03",
    title: "360° Walkthroughs",
    desc: "Immersive virtual tours to experience spaces before they exist.",
  },
];

const PROCESS = [
  {
    num: "01",
    title: "Discovery",
    desc: "We start by understanding your vision, checking drawings, and clarifying the mood and style.",
  },
  {
    num: "02",
    title: "Modeling",
    desc: "We build the detailed 3D geometry of your space, ensuring accurate scale and architectural detailing.",
  },
  {
    num: "03",
    title: "Rendering",
    desc: "Materials, textures, and lighting are applied to create photorealistic drafts for your review.",
  },
  {
    num: "04",
    title: "Refinement",
    desc: "We polish the final high-resolution images, adjusting colors and contrast for maximum impact.",
  },
];

const SELECTED_WORKS = [
  { img: "interior", title: "Modern Living Room", sub: "Interior Design" },
  { img: "exterior", title: "Sunset Villa", sub: "Exterior Visualization" },
  { img: "kitchen", title: "Minimalist Kitchen", sub: "Interior Detail" },
];

export default function Regnant() {
  const [page, setPage] = useState("home");
  const [filter, setFilter] = useState("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalProject, setModalProject] = useState(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [testiIndex, setTestiIndex] = useState(0);
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [errors, setErrors] = useState({});
  const [sentRef, setSentRef] = useState(null);

  /* Hero blueprint -> render wipe (scroll-driven, px-safe clip-path). */
  const heroRef = useRef(null);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const wipeBottom = useTransform(heroProgress, [0, 1], [0, 100]);
  const blueprintClip = useMotionTemplate`inset(0px 0px ${wipeBottom}% 0px)`;
  const scanTop = useTransform(heroProgress, [0, 1], [100, 0]);
  const scanTopTpl = useMotionTemplate`${scanTop}%`;
  const renderPct = useTransform(heroProgress, [0, 1], [0, 100]);
  const renderPctRound = useTransform(renderPct, (v) => Math.round(v));
  const heroContentY = useTransform(heroProgress, [0, 1], [0, 110]);
  const heroContentOpacity = useTransform(heroProgress, [0, 0.8], [1, 0]);

  /* Gold render-progress line under the nav (raw page scroll). */
  const { scrollYProgress: pageProgress } = useScroll();
  const progressScale = useTransform(pageProgress, [0, 1], [0, 1]);

  /* Process connecting line, drawn by section scroll. */
  const processRef = useRef(null);
  const { scrollYProgress: processProgress } = useScroll({
    target: processRef,
    offset: ["start 0.85", "end 0.5"],
  });

  /* Sub-page change: back to top + re-measure (App does this for the
     outer page switch; Regnant owns its inner home/projects switch). */
  useEffect(() => {
    scrollTopInstant();
    const t = setTimeout(() => window.dispatchEvent(new Event("resize")), 450);
    return () => clearTimeout(t);
  }, [page]);

  /* Lock scroll while the modal is open. */
  useEffect(() => {
    const lenis = getLenis();
    if (modalProject) {
      try {
        lenis?.stop();
      } catch (e) {
        /* native scroll lock below still applies */
      }
      document.body.style.overflow = "hidden";
    } else {
      try {
        lenis?.start();
      } catch (e) {
        /* ignore */
      }
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      try {
        lenis?.start();
      } catch (e) {
        /* ignore */
      }
    };
  }, [modalProject]);

  /* Keyboard: Esc closes lightbox then modal; arrows move the gallery. */
  useEffect(() => {
    if (!modalProject) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (lightbox) setLightbox(false);
        else setModalProject(null);
      }
      if (e.key === "ArrowLeft") shiftGallery(-1);
      if (e.key === "ArrowRight") shiftGallery(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalProject, lightbox, galleryIndex]);

  function goSection(id) {
    setMenuOpen(false);
    if (page !== "home") {
      setPage("home");
      setTimeout(() => scrollToSection(id), 120);
    } else {
      scrollToSection(id);
    }
  }
  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const lenis = getLenis();
    if (lenis) {
      try {
        lenis.scrollTo(el, { offset: -64 });
        return;
      } catch (e) {
        /* fall through to native */
      }
    }
    el.scrollIntoView({ behavior: "smooth" });
  }
  function goProjects() {
    setMenuOpen(false);
    setPage("projects");
  }

  function openModal(project) {
    setGalleryIndex(0);
    setLightbox(false);
    setModalProject(project);
  }
  function closeModal() {
    setModalProject(null);
    setLightbox(false);
  }
  function shiftGallery(dir) {
    if (!modalProject) return;
    const n = modalProject.images.length;
    setGalleryIndex((i) => (i + dir + n) % n);
  }

  function submitForm(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Please enter a valid email address.";
    if (!form.message.trim()) next.message = "Please write a short message.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSentRef(`RG-2026-${String(Math.floor(1000 + Math.random() * 9000))}`);
  }

  const visibleProjects =
    filter === "all" ? PROJECTS : PROJECTS.filter((p) => p.category === filter);
  const gallerySrc = modalProject
    ? IMG[modalProject.images[galleryIndex]]
    : null;

  return (
    <div className="rg-root">
      {/* Gold render-progress line */}
      <motion.div
        className="rg-progress-line"
        style={{ scaleX: progressScale }}
        aria-hidden="true"
      />

      {/* Nav */}
      <header className="rg-nav">
        <button className="rg-logo" onClick={() => goSection("rg-top")}>
          REGNANT
        </button>
        <nav className={`rg-nav-links ${menuOpen ? "rg-nav-open" : ""}`}>
          <button onClick={goProjects}>Projects</button>
          <button onClick={() => goSection("rg-services")}>Services</button>
          <button onClick={() => goSection("rg-about")}>About</button>
          <button onClick={() => goSection("rg-contact")}>Contact</button>
        </nav>
        <button
          className="rg-hamburger"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      <AnimatePresence mode="wait">
        {page === "home" ? (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            {/* HERO — blueprint wipes to render as you scroll */}
            <section className="rg-hero" id="rg-top" ref={heroRef} data-testid="hero">
              <div className="rg-hero-media">
                <img className="rg-hero-render" src={IMG.hero} alt="Regnant Design hero render" />
                <motion.div className="rg-hero-blueprint" style={{ clipPath: blueprintClip }}>
                  <img src={IMG.hero} alt="" aria-hidden="true" />
                  <span className="rg-hero-grid" aria-hidden="true" />
                </motion.div>
                <motion.div className="rg-hero-scan" style={{ top: scanTopTpl }} aria-hidden="true" />
                <div className="rg-hero-shade" aria-hidden="true" />
              </div>
              <motion.div
                className="rg-hero-content"
                style={{ y: heroContentY, opacity: heroContentOpacity }}
              >
                <p className="rg-hero-kicker">3D Visualization Studio</p>
                <h1 className="rg-hero-title">
                  <motion.span
                    initial={{ opacity: 0, y: 34 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  >
                    Precision.
                  </motion.span>{" "}
                  <motion.span
                    initial={{ opacity: 0, y: 34 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  >
                    Passion.
                  </motion.span>{" "}
                  <motion.span
                    className="rg-hero-title-gold"
                    initial={{ opacity: 0, y: 34 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.46, ease: [0.22, 1, 0.36, 1] }}
                  >
                    Perfection.
                  </motion.span>
                </h1>
                <motion.p
                  className="rg-hero-sub"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.65 }}
                >
                  Regnant Design is a boutique 3D visualization studio crafting
                  hyper-realistic imagery for architects, developers, and designers
                  worldwide.
                </motion.p>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.8 }}
                >
                  <button className="rg-btn" onClick={goProjects}>
                    View Portfolio <ArrowRight size={16} />
                  </button>
                </motion.div>
              </motion.div>
              <div className="rg-hero-render-meter" aria-hidden="true">
                <span>Blueprint</span>
                <span className="rg-hero-render-track">
                  <motion.span
                    className="rg-hero-render-fill"
                    style={{ scaleX: heroProgress }}
                  />
                </span>
                <span>
                  Render <motion.span>{renderPctRound}</motion.span>%
                </span>
              </div>
            </section>

            {/* STATS */}
            <section className="rg-stats" data-testid="stats">
              <Stat target={5} suffix="+" label="Years Experience" />
              <Stat target={150} suffix="+" label="Projects Delivered" />
              <Stat target={30} suffix="+" label="Global Clients" />
              <Stat target={100} suffix="%" label="Satisfaction" />
            </section>

            {/* SELECTED WORKS */}
            <section className="rg-section" id="rg-work">
              <SectionHead
                kicker="Selected Works"
                title="From Blueprint to Reality"
                sub="Every frame starts as a line drawing and ends as a place you can feel. Scroll the hero, then drag the slider below."
              />
              <div className="rg-works-grid">
                {SELECTED_WORKS.map((w, i) => (
                  <motion.button
                    key={w.title}
                    className="rg-work"
                    onClick={goProjects}
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.6, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="rg-work-imgwrap">
                      <img className="rg-work-clay" src={IMG[w.img]} alt="" aria-hidden="true" />
                      <img className="rg-work-full" src={IMG[w.img]} alt={w.title} loading="lazy" />
                      <span className="rg-work-sweep" aria-hidden="true" />
                    </span>
                    <span className="rg-work-overlay">
                      <span className="rg-work-title">{w.title}</span>
                      <span className="rg-work-sub">{w.sub}</span>
                    </span>
                  </motion.button>
                ))}
              </div>

              {/* Clay / Final compare */}
              <div className="rg-compare-block">
                <div className="rg-compare-head">
                  <p className="rg-kicker">Featured — Crestline Villa</p>
                  <h3>Drag the line. Clay becomes final.</h3>
                  <p>
                    The same frame, before and after materials, light, and
                    atmosphere. This is what a render pass actually adds.
                  </p>
                </div>
                <CompareSlider />
              </div>
            </section>

            {/* SERVICES */}
            <section className="rg-section rg-section-alt" id="rg-services">
              <SectionHead kicker="What We Do" title="Our Services" />
              <div className="rg-services-grid">
                {SERVICES.map((s, i) => (
                  <motion.div
                    key={s.num}
                    className="rg-service"
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.55, delay: i * 0.1, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="rg-service-num">{s.num}</span>
                    <h3>{s.title}</h3>
                    <p>{s.desc}</p>
                    <span className="rg-service-line" aria-hidden="true" />
                  </motion.div>
                ))}
              </div>
            </section>

            {/* PROCESS */}
            <section className="rg-section" id="rg-process" ref={processRef}>
              <SectionHead kicker="How It Works" title="Our Process" />
              <div className="rg-process-track" aria-hidden="true">
                <motion.span
                  className="rg-process-fill"
                  style={{ scaleX: processProgress }}
                />
              </div>
              <div className="rg-process-grid">
                {PROCESS.map((s, i) => (
                  <motion.div
                    key={s.num}
                    className="rg-step"
                    initial={{ opacity: 0, y: 26 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.55, delay: i * 0.09, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <span className="rg-step-num">{s.num}</span>
                    <h4>{s.title}</h4>
                    <p>{s.desc}</p>
                  </motion.div>
                ))}
              </div>
            </section>

            {/* ABOUT */}
            <section className="rg-section rg-about" id="rg-about">
              <div className="rg-about-text">
                <SectionHead kicker="The Studio" title="About Regnant" />
                <p>
                  Founded with a passion for architectural storytelling, Regnant
                  Design bridges the gap between technical blueprints and emotional
                  experiences.
                </p>
                <p>
                  Led by Parth Ukani, our studio specializes in high-end CGI that
                  helps architects sell their vision and developers sell their
                  properties. We don&rsquo;t just render walls; we render
                  lifestyles. Every shadow, reflection, and texture is meticulously
                  crafted to create an atmosphere that feels undeniably real.
                </p>
                <p className="rg-about-quote">
                  &ldquo;We don&rsquo;t just render walls; we render
                  lifestyles.&rdquo;
                </p>
                <p className="rg-about-sig">Parth Ukani — Founder, Regnant Design</p>
              </div>
              <motion.div
                className="rg-about-imgwrap"
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              >
                <img src={IMG.about} alt="Regnant Design studio work" loading="lazy" />
                <span className="rg-about-frame" aria-hidden="true" />
              </motion.div>
            </section>

            {/* TESTIMONIALS */}
            <section className="rg-section rg-section-alt">
              <SectionHead kicker="Client Words" title="What Clients Say" />
              <div className="rg-testi" data-testid="testimonials">
                <AnimatePresence mode="wait">
                  <motion.blockquote
                    key={testiIndex}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.35 }}
                  >
                    <span className="rg-testi-mark" aria-hidden="true">&ldquo;</span>
                    <p>{TESTIMONIALS[testiIndex].quote}</p>
                    <footer>
                      <b>{TESTIMONIALS[testiIndex].name}</b>
                      <span>{TESTIMONIALS[testiIndex].role}</span>
                    </footer>
                  </motion.blockquote>
                </AnimatePresence>
                <div className="rg-testi-nav">
                  {TESTIMONIALS.map((t, i) => (
                    <button
                      key={t.name}
                      className={i === testiIndex ? "rg-testi-dot rg-testi-dot-active" : "rg-testi-dot"}
                      onClick={() => setTestiIndex(i)}
                      aria-label={`Show testimonial ${i + 1}`}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* INSTAGRAM */}
            <section className="rg-section">
              <SectionHead kicker="Follow Us" title="@regnant_design" sub="Follow us on Instagram" />
              <div className="rg-insta-grid">
                {["insta1", "insta2", "insta3", "insta4"].map((key, i) => (
                  <motion.a
                    key={key}
                    className="rg-insta"
                    href="https://www.instagram.com/regnant_design"
                    target="_blank"
                    rel="noreferrer"
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.5, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <img src={IMG[key]} alt="Regnant Design on Instagram" loading="lazy" />
                    <span className="rg-insta-overlay">
                      <Instagram size={26} />
                    </span>
                  </motion.a>
                ))}
              </div>
            </section>

            {/* CONTACT */}
            <section className="rg-section rg-contact" id="rg-contact">
              <div className="rg-contact-info">
                <SectionHead kicker="Start A Project" title="Let&rsquo;s Collaborate" />
                <p>Have a project in mind? Reach out to us.</p>
                <a className="rg-info-item" href="mailto:Info@regnantdesign.com">
                  <Mail size={18} /> Info@regnantdesign.com
                </a>
                <a
                  className="rg-info-item"
                  href="https://www.behance.net/ukaniparth"
                  target="_blank"
                  rel="noreferrer"
                >
                  <ArrowUpRight size={18} /> behance.net/ukaniparth
                </a>
                <a
                  className="rg-info-item"
                  href="https://www.instagram.com/regnant_design"
                  target="_blank"
                  rel="noreferrer"
                >
                  <Instagram size={18} /> @regnant_design
                </a>
              </div>
              {sentRef ? (
                <div className="rg-success" data-testid="contact-success">
                  <span className="rg-success-check">✓</span>
                  <h3>Message received.</h3>
                  <p>
                    Thank you — the studio will get back to you soon. Your
                    reference number is:
                  </p>
                  <p className="rg-success-ref" data-testid="contact-ref">{sentRef}</p>
                  <button
                    className="rg-btn rg-btn-ghost"
                    onClick={() => {
                      setSentRef(null);
                      setForm({ name: "", email: "", message: "" });
                    }}
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form className="rg-form" data-testid="contact-form" onSubmit={submitForm} noValidate>
                  <div className="rg-field">
                    <input
                      type="text"
                      placeholder="Name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      aria-label="Name"
                    />
                    {errors.name && <span className="rg-error">{errors.name}</span>}
                  </div>
                  <div className="rg-field">
                    <input
                      type="email"
                      placeholder="Email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      aria-label="Email"
                    />
                    {errors.email && <span className="rg-error">{errors.email}</span>}
                  </div>
                  <div className="rg-field">
                    <textarea
                      rows={5}
                      placeholder="Message"
                      value={form.message}
                      onChange={(e) => setForm({ ...form, message: e.target.value })}
                      aria-label="Message"
                    />
                    {errors.message && <span className="rg-error">{errors.message}</span>}
                  </div>
                  <button type="submit" className="rg-btn">
                    Send Message <ArrowRight size={16} />
                  </button>
                </form>
              )}
            </section>
          </motion.div>
        ) : (
          <motion.div
            key="projects"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            {/* PROJECTS PAGE */}
            <section className="rg-page-hero">
              <p className="rg-kicker">The Portfolio</p>
              <h1>Client Projects</h1>
              <p>
                Every project is a collaboration. Here is a complete view of our
                recent work across residential, commercial, and hospitality
                spaces.
              </p>
              <button className="rg-btn" onClick={() => goSection("rg-contact")}>
                Start a Project <ArrowRight size={16} />
              </button>
            </section>

            <section className="rg-section">
              <p className="rg-projects-intro">
                Explore our complete client portfolio with timelines, project
                types, and the design intent behind each visualization. Click
                any project to view full details.
              </p>
              <div className="rg-filters" data-testid="filters">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    className={filter === f.id ? "rg-filter rg-filter-active" : "rg-filter"}
                    data-testid="filter-pill"
                    data-filter={f.id}
                    onClick={() => setFilter(f.id)}
                    aria-pressed={filter === f.id}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="rg-projects-grid">
                {visibleProjects.map((p, i) => (
                  <ProjectCard key={p.id} project={p} index={i} onOpen={openModal} />
                ))}
              </div>
              {visibleProjects.length === 0 && (
                <p className="rg-empty">No projects in this category yet.</p>
              )}
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FOOTER */}
      <footer className="rg-footer">
        <div className="rg-footer-social">
          <a href="https://www.instagram.com/regnant_design" target="_blank" rel="noreferrer" aria-label="Instagram">
            <Instagram size={20} />
          </a>
          <a href="https://www.behance.net/ukaniparth" target="_blank" rel="noreferrer" aria-label="Behance">
            <ArrowUpRight size={20} />
          </a>
        </div>
        <p>© 2026 Regnant Design. All rights reserved.</p>
      </footer>

      {/* PROJECT MODAL */}
      <AnimatePresence>
        {modalProject && (
          <motion.div
            className="rg-modal"
            data-testid="project-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            role="dialog"
            aria-modal="true"
            aria-label={modalProject.title}
          >
            <div className="rg-modal-backdrop" onClick={closeModal} aria-hidden="true" />
            <div className="rg-modal-content">
              <button className="rg-modal-close" onClick={closeModal} aria-label="Close details">
                <X size={22} />
              </button>
              <div className="rg-modal-grid">
                <div className="rg-modal-gallery">
                  <div className="rg-modal-frame">
                    <img
                      src={gallerySrc}
                      alt={`${modalProject.title} image ${galleryIndex + 1}`}
                      onClick={() => setLightbox(true)}
                      data-testid="modal-image"
                    />
                    {modalProject.images.length > 1 && (
                      <>
                        <button
                          className="rg-modal-nav rg-modal-prev"
                          onClick={() => shiftGallery(-1)}
                          aria-label="Previous image"
                          data-testid="modal-prev"
                        >
                          <ChevronLeft size={22} />
                        </button>
                        <button
                          className="rg-modal-nav rg-modal-next"
                          onClick={() => shiftGallery(1)}
                          aria-label="Next image"
                          data-testid="modal-next"
                        >
                          <ChevronRight size={22} />
                        </button>
                      </>
                    )}
                  </div>
                  <p className="rg-modal-counter" data-testid="modal-counter">
                    {galleryIndex + 1} / {modalProject.images.length}
                  </p>
                  <div className="rg-modal-thumbs">
                    {modalProject.images.map((key, i) => (
                      <button
                        key={`${key}-${i}`}
                        className={i === galleryIndex ? "rg-thumb rg-thumb-active" : "rg-thumb"}
                        onClick={() => setGalleryIndex(i)}
                        aria-label={`Show image ${i + 1}`}
                        data-testid="modal-thumb"
                      >
                        <img src={IMG[key]} alt={`Thumbnail ${i + 1}`} loading="lazy" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rg-modal-details">
                  <h2 data-testid="modal-title">{modalProject.title}</h2>
                  <p className="rg-modal-desc">{modalProject.desc}</p>
                  <div className="rg-modal-meta">
                    <div>
                      Client<span>{modalProject.client}</span>
                    </div>
                    <div>
                      Type<span>{modalProject.type}</span>
                    </div>
                    <div>
                      Location<span>{modalProject.location}</span>
                    </div>
                    <div>
                      Year<span>{modalProject.year}</span>
                    </div>
                    <div>
                      Timeline<span>{modalProject.duration}</span>
                    </div>
                    <div>
                      Scope<span>{modalProject.scope}</span>
                    </div>
                  </div>
                  <div className="rg-modal-section">
                    <p className="rg-modal-section-title">Deliverables</p>
                    <div className="rg-modal-pills">
                      {modalProject.deliverables.map((d) => (
                        <span className="rg-pill" key={d}>
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="rg-modal-section">
                    <p className="rg-modal-section-title">Highlights</p>
                    <div className="rg-modal-pills">
                      {modalProject.highlights.map((h) => (
                        <span className="rg-pill rg-pill-gold" key={h}>
                          {h}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    className="rg-btn rg-btn-ghost"
                    onClick={() => {
                      closeModal();
                      goSection("rg-contact");
                    }}
                  >
                    Start Similar <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LIGHTBOX */}
      <AnimatePresence>
        {lightbox && modalProject && (
          <motion.div
            className="rg-lightbox"
            data-testid="lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            role="dialog"
            aria-modal="true"
            aria-label="Full screen project image"
            onClick={() => setLightbox(false)}
          >
            <button
              className="rg-lightbox-close"
              onClick={() => setLightbox(false)}
              aria-label="Close lightbox"
            >
              <X size={26} />
            </button>
            <button
              className="rg-lightbox-nav rg-lightbox-prev"
              onClick={(e) => {
                e.stopPropagation();
                shiftGallery(-1);
              }}
              aria-label="Previous image"
            >
              <ChevronLeft size={28} />
            </button>
            <img
              className="rg-lightbox-img"
              src={gallerySrc}
              alt={`${modalProject.title} image ${galleryIndex + 1}`}
              onClick={(e) => e.stopPropagation()}
            />
            <button
              className="rg-lightbox-nav rg-lightbox-next"
              onClick={(e) => {
                e.stopPropagation();
                shiftGallery(1);
              }}
              aria-label="Next image"
            >
              <ChevronRight size={28} />
            </button>
            <p className="rg-lightbox-counter">
              {galleryIndex + 1} / {modalProject.images.length}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
