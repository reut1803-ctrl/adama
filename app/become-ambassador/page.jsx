"use client";

// ============================================================================
//  "להיות שגריר/ה באדמה" - עמוד ההרשמה הציבורי.
//
//  יחידה סגורה: נתיב משלה, אוסף משלה, ושתי שכבות ייעודיות בלבד -
//  התוכן (ambassadorContent) והפניות (ambassadorApplications). היא אינה
//  נוגעת בשום מסך או זרימה אחרים במערכת.
//
//  כל מילה בעמוד מגיעה משכבת התוכן, ולכן המנהלת עורכת את הכול מלוח
//  הבקרה. ברירת המחדל מצוירת מיד, וההגדרות השמורות מחליפות אותה ברגע
//  שהן חוזרות מהרשת - כך אין רגע אחד של מסך ריק.
//
//  השפה העיצובית: בהיר, חם ומאוורר. נייר חם, קשת אבן עם קו זהב דק,
//  וירוק עדין של שדה. התנועה ב-GSAP ותמיד כ-from, כך שמצב המנוחה של
//  הדף הוא "הכול גלוי" - וגם אם הספרייה לא נטענה, שום דבר לא נעלם.
// ============================================================================

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeft, Check, Loader2, ArrowDown } from "lucide-react";
import { saveAmbassadorApplication } from "@/lib/crm/ambassadorApplications";
import { DEFAULT_CONTENT, loadAmbassadorContent } from "@/lib/crm/ambassadorContent";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const img = (n) => `${BASE}/assets/event/${n}`;

/* ───────── בדיקות שדה ─────────
   נייד (05X), קווי (02/03/04/08/09) ומספרי 07X. מקבלים רווחים, מקפים
   ו-+972, ומנקים הכול לספרות לפני הבדיקה. */
const digitsOf = (v) => String(v || "").replace(/[^0-9+]/g, "").replace(/^\+?972/, "0").replace(/[^0-9]/g, "");
const isIsraeliPhone = (v) => {
  const d = digitsOf(v);
  return /^05\d{8}$/.test(d) || /^07\d{8}$/.test(d) || /^0[23489]\d{7}$/.test(d);
};
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());

export default function BecomeAmbassadorPage() {
  // ברירת המחדל מצוירת מיד; ההגדרות השמורות מחליפות אותה כשהן חוזרות
  const [content, setContent] = useState(DEFAULT_CONTENT);
  const [values, setValues] = useState({ name: "", phone: "", email: "" });
  const [invalid, setInvalid] = useState({});
  const [state, setState] = useState("idle"); // idle | sending | error | done
  const [err, setErr] = useState("");

  const root = useRef(null);
  const formRef = useRef(null);

  const questions = content.questions || [];
  const set = (patch) => {
    setValues((v) => ({ ...v, ...patch }));
    // ברגע שנוגעים בשדה שסומן כחסר, הסימון יורד ממנו
    setInvalid((m) => {
      const next = { ...m };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      const { content: loaded } = await loadAmbassadorContent();
      if (alive) setContent(loaded);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const scrollToForm = useCallback(() => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  /* ───────── התנועה ─────────
     useLayoutEffect רץ לפני הציור, ולכן ה-from נתפס בלי הבהוב.
     ScrollTrigger.refresh נקרא אחרי שהתוכן האמיתי נכנס, כי גובה הדף
     משתנה ובלעדיו הטריגרים היו יושבים על המקומות הישנים. */
  useLayoutEffect(() => {
    if (!root.current) return undefined;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context((self) => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(self.selector(".intro"), {
          y: 20,
          autoAlpha: 0,
          duration: 0.8,
          stagger: 0.12,
          delay: 0.1,
          ease: "power3.out",
        });
        gsap.from(".arch", { scale: 0.94, autoAlpha: 0, duration: 1.1, delay: 0.5, ease: "power3.out" });
        gsap.from(".hero-cue", { autoAlpha: 0, duration: 0.6, delay: 1.1 });

        // הקשת נעה לאט יותר מהדף. עומק עדין, בלי להסיח.
        gsap.to(".arch-photo", {
          yPercent: 8,
          ease: "none",
          scrollTrigger: { trigger: ".arch", start: "top bottom", end: "bottom top", scrub: true },
        });

        self.selector(".reveal").forEach((el) => {
          gsap.from(el, {
            y: 26,
            autoAlpha: 0,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 90%" },
          });
        });

        const group = (sel, trigger) => {
          const items = self.selector(sel);
          if (!items.length) return;
          gsap.from(items, {
            y: 28,
            autoAlpha: 0,
            duration: 0.75,
            stagger: 0.1,
            ease: "power3.out",
            scrollTrigger: { trigger: trigger || items[0], start: "top 88%" },
          });
        };
        group(".qa-card", ".qa-list");
        group(".form-row", ".form-card");
      });
    }, root);

    // רשת ביטחון, ובכוונה לא דרך GSAP: אם משום מה אנימציית הפתיח לא
    // הסתיימה, אף שורה ואף כפתור לא יישארו מוסתרים על המסך.
    const guard = window.setTimeout(() => {
      root.current?.querySelectorAll(".intro, .arch, .hero-cue").forEach((el) => {
        const cs = window.getComputedStyle(el);
        if (Number(cs.opacity) < 1 || cs.visibility === "hidden") {
          el.style.opacity = "1";
          el.style.visibility = "visible";
          el.style.transform = "none";
        }
      });
    }, 3000);

    return () => {
      window.clearTimeout(guard);
      ctx.revert();
    };
  }, []);

  // התוכן האמיתי משנה את גובה הדף, והטריגרים צריכים למדוד מחדש
  useEffect(() => {
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => window.clearTimeout(t);
  }, [content]);

  useEffect(() => {
    if (state === "done") ScrollTrigger.getAll().forEach((t) => t.kill());
  }, [state]);

  /* ───────── שליחה ─────────
     בודקים הכול מראש, מסמנים כל שדה חסר, ומגלגלים אל הראשון שבהם.
     כך לעולם לא נשלח טופס חסר, והמשתמש/ת רואה בדיוק מה חסר ואיפה. */
  const submit = async () => {
    if (state === "sending") return;
    const bad = {};
    if (values.name.trim().length < 2) bad.name = "צריך שם מלא";
    if (!values.phone.trim()) bad.phone = "צריך מספר טלפון";
    else if (!isIsraeliPhone(values.phone)) bad.phone = "המספר לא נראה תקין. למשל 050-0000000";
    if (!values.email.trim()) bad.email = "צריך כתובת מייל";
    else if (!isEmail(values.email)) bad.email = "הכתובת לא נראית תקינה";
    questions.forEach((q) => {
      if (q.required && !String(values[q.key] || "").trim()) bad[q.key] = "השאלה הזו היא שדה חובה";
    });

    setInvalid(bad);
    const keys = Object.keys(bad);
    if (keys.length) {
      setState("error");
      setErr(
        keys.length === 1
          ? "חסר פרט אחד כדי לשלוח"
          : `חסרים ${keys.length} פרטים כדי לשלוח`
      );
      const el = root.current?.querySelector(`[data-field="${keys[0]}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setErr("");
    setState("sending");
    try {
      await saveAmbassadorApplication(values, questions);
      setState("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setState("error");
      setErr("השליחה לא הצליחה כרגע. שום דבר ממה שכתבת לא נמחק — אפשר לנסות שוב בעוד רגע.");
    }
  };

  /* ───────── מסך התודה ───────── */
  if (state === "done") {
    return (
      <div dir="rtl" className="amb-root min-h-screen bg-[#FBF8F2]">
        <Sun />
        <div className="relative mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
          <Wordmark size={30} />
          <span className="mt-9 flex h-[74px] w-[74px] items-center justify-center rounded-full bg-[#EDF2EA] ring-1 ring-[#CBDAC3]">
            <Check size={34} strokeWidth={2.2} className="text-[#5E7A53]" />
          </span>
          <h1 className="mt-7 text-[30px] font-bold leading-[1.22] text-[#3B3028]">{content.doneTitle}</h1>
          <p className="mt-5 max-w-[31ch] text-[16px] leading-[1.9] text-[#7E7063]">{content.doneBody}</p>
          <p className="mt-7 max-w-[29ch] text-[14.5px] leading-[1.9] text-[#A2937F]">{content.doneNote}</p>
          <span aria-hidden="true" className="mt-10 h-px w-16 bg-[#C9A227]/40" />
        </div>
      </div>
    );
  }

  /* ───────── העמוד ───────── */
  return (
    <div dir="rtl" ref={root} className="amb-root min-h-screen overflow-x-hidden bg-[#FBF8F2]">
      <Styles />

      {/* ════════════════ פתיח ════════════════ */}
      <header className="relative px-6 pb-14 pt-12">
        <Sun />
        <div className="relative mx-auto w-full max-w-xl text-center">
          <span className="intro block">
            <Wordmark size={28} />
          </span>

          <p className="intro mt-7 text-[12px] font-bold tracking-[0.24em] text-[#B08D3C]">
            {content.eyebrow}
          </p>

          <h1 className="intro mt-4 text-balance text-[40px] font-bold leading-[1.12] text-[#3B3028]">
            {content.title}
            {content.titleAccent ? (
              <>
                <br />
                <span className="text-[#A8584A]">{content.titleAccent}</span>
              </>
            ) : null}
          </h1>

          <p className="intro mx-auto mt-5 max-w-[30ch] text-balance text-[17px] leading-[1.8] text-[#7E7063]">
            {content.sub}
          </p>

          <button
            onClick={scrollToForm}
            className="intro mt-8 inline-flex min-h-[54px] items-center justify-center gap-2.5 rounded-full bg-[#A8584A] px-9 text-[17px] font-bold text-white shadow-[0_16px_34px_-14px_rgba(168,88,74,0.75)] transition-colors hover:bg-[#8E4639] active:scale-[0.97]"
          >
            {content.cta} <ArrowLeft size={19} strokeWidth={2.4} />
          </button>

          {/* הקשת: הצורה מהעיצוב המודפס של אדמה, עם קו זהב דק */}
          <div className="arch relative mx-auto mt-12 w-full max-w-[380px]">
            <div className="overflow-hidden rounded-t-[190px] rounded-b-[28px] ring-1 ring-[#DCC79A] shadow-[0_26px_60px_-30px_rgba(90,68,42,0.5)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img("shepherd.jpg")}
                alt=""
                aria-hidden="true"
                className="arch-photo h-[360px] w-full scale-[1.08] object-cover"
              />
            </div>
            <span
              aria-hidden="true"
              className="hero-cue amb-cue absolute -bottom-9 left-1/2 -translate-x-1/2 text-[#C9A227]/70"
            >
              <ArrowDown size={20} strokeWidth={2.2} />
            </span>
          </div>
        </div>
      </header>

      {/* ════════════════ שאלה ותשובה ════════════════ */}
      <section className="px-6 pb-16 pt-16">
        <div className="mx-auto w-full max-w-xl">
          <p className="reveal text-center text-[12px] font-bold tracking-[0.22em] text-[#B08D3C]">
            {content.qaEyebrow}
          </p>
          <h2 className="reveal mt-3.5 text-center text-[29px] font-bold leading-[1.26] text-[#3B3028]">
            {content.qaTitle}
            {content.qaTitleAccent ? (
              <>
                <br />
                <span className="text-[#A8584A]">{content.qaTitleAccent}</span>
              </>
            ) : null}
          </h2>

          <div className="qa-list mt-9 space-y-3.5">
            {(content.qa || []).map((item, i) => (
              <article
                key={`${item.q}-${i}`}
                className="qa-card rounded-[26px] border border-[#EDE2CF] bg-white p-6 shadow-[0_12px_34px_-24px_rgba(90,68,42,0.5)]"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F6EFDF] text-[12.5px] font-bold text-[#B08D3C]">
                    {i + 1}
                  </span>
                  <h3 className="text-[18px] font-bold leading-[1.45] text-[#A8584A]">{item.q}</h3>
                </div>
                <p className="mt-3 pr-10 text-[15.5px] leading-[1.85] text-[#5E5247]">{item.a}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════ מילה למי שחושש/ת ════════════════ */}
      <section className="px-6 pb-16">
        <div className="reveal mx-auto w-full max-w-xl rounded-[30px] bg-[#EDF2EA] p-8 text-center ring-1 ring-[#D4E0CC]">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/70 ring-1 ring-[#CBDAC3]">
            <Sprout />
          </span>
          <h2 className="mt-5 text-[23px] font-bold leading-[1.4] text-[#3B3028]">{content.calmTitle}</h2>
          <p className="mx-auto mt-4 max-w-[33ch] text-[15.5px] leading-[1.9] text-[#5E6B57]">
            {content.calmBody}
          </p>
          <p className="mx-auto mt-4 max-w-[31ch] text-[14.5px] leading-[1.85] text-[#7A8673]">
            {content.calmNote}
          </p>
        </div>
      </section>

      {/* ════════════════ הטופס ════════════════ */}
      <section ref={formRef} className="scroll-mt-4 px-5 pb-16">
        <div className="mx-auto w-full max-w-xl">
          <div className="text-center">
            <p className="reveal text-[12px] font-bold tracking-[0.22em] text-[#B08D3C]">
              {content.formEyebrow}
            </p>
            <h2 className="reveal mt-3.5 text-[29px] font-bold leading-[1.26] text-[#3B3028]">
              {content.formTitle}
            </h2>
            <p className="reveal mx-auto mt-4 max-w-[32ch] text-[15.5px] leading-[1.8] text-[#7E7063]">
              {content.formSub}
            </p>
          </div>

          <div className="form-card mt-8 rounded-[30px] border border-[#EDE2CF] bg-white p-6 shadow-[0_22px_54px_-32px_rgba(90,68,42,0.55)] sm:p-8">
            <div className="form-row" data-field="name">
              <Field
                label={content.labelName}
                required
                error={invalid.name}
                value={values.name}
                onChange={(v) => set({ name: v })}
                placeholder="איך קוראים לך?"
                autoComplete="name"
              />
            </div>
            <div className="form-row mt-5" data-field="phone">
              <Field
                label={content.labelPhone}
                required
                error={invalid.phone}
                value={values.phone}
                onChange={(v) => set({ phone: v })}
                placeholder="050-0000000"
                type="tel"
                dir="ltr"
                inputMode="numeric"
                autoComplete="tel"
              />
            </div>
            <div className="form-row mt-5" data-field="email">
              <Field
                label={content.labelEmail}
                required
                error={invalid.email}
                value={values.email}
                onChange={(v) => set({ email: v })}
                placeholder="name@example.com"
                type="email"
                dir="ltr"
                inputMode="email"
                autoComplete="email"
              />
            </div>

            {questions.length > 0 && (
              <div className="form-row mt-9 flex items-center gap-3">
                <span aria-hidden="true" className="h-px flex-1 bg-[#EDE2CF]" />
                <span className="text-[11.5px] font-bold tracking-[0.18em] text-[#B08D3C]">
                  {content.questionsDivider}
                </span>
                <span aria-hidden="true" className="h-px flex-1 bg-[#EDE2CF]" />
              </div>
            )}

            {questions.map((q, i) => (
              <div key={q.key} className="form-row mt-6" data-field={q.key}>
                <Field
                  label={q.label}
                  index={i + 1}
                  hint={q.prompt}
                  required={q.required}
                  error={invalid[q.key]}
                  value={values[q.key] || ""}
                  onChange={(v) => set({ [q.key]: v })}
                  placeholder={q.placeholder}
                  area
                />
              </div>
            ))}

            {err && (
              <p
                role="alert"
                className="mt-6 rounded-2xl border border-[#E8C4C0] bg-[#FBEDEC] px-4 py-3 text-[13.5px] font-bold leading-relaxed text-[#B33F3F]"
              >
                {err}
              </p>
            )}

            <button
              onClick={submit}
              disabled={state === "sending"}
              className="mt-7 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#A8584A] text-[17px] font-bold text-white shadow-[0_16px_34px_-16px_rgba(168,88,74,0.85)] transition-colors hover:bg-[#8E4639] active:scale-[0.98] disabled:opacity-60"
            >
              {state === "sending" ? (
                <>
                  <Loader2 size={19} className="animate-spin" /> שולח/ת…
                </>
              ) : (
                <>
                  {content.submit} <ArrowLeft size={19} strokeWidth={2.4} />
                </>
              )}
            </button>

            <p className="mt-4 text-center text-[12.5px] leading-[1.8] text-[#A2937F]">{content.privacy}</p>
          </div>
        </div>
      </section>

      <footer className="px-6 pb-14 text-center">
        <Wordmark size={24} />
        <p className="mt-4 text-[12.5px] leading-[1.9] text-[#A2937F]">
          אדמה · מאגר השידוכים לחוות ולגבעות
        </p>
      </footer>
    </div>
  );
}

/* ───────────────────────── חלקים ───────────────────────── */

// הלוגו של אדמה, בזהב של העיצוב המודפס. טקסט ולא תמונה, ולכן חד בכל
// גודל מסך ואינו מוסיף שום קובץ להורדה.
function Wordmark({ size = 28 }) {
  return (
    <span className="mx-auto flex w-fit flex-col items-center">
      <span
        className="font-bold leading-none text-[#B08D3C]"
        style={{
          fontSize: size,
          letterSpacing: "0.14em",
          // הריווח בין האותיות מוסיף רווח אחרי האות האחרונה, ובעברית
          // הוא נופל משמאל. ריפוד זהה מימין מחזיר את המילה למרכז.
          paddingInlineStart: "0.14em",
        }}
      >
        אדמה
      </span>
      <span aria-hidden="true" className="mt-2 h-px w-11 bg-[#C9A227]/50" />
    </span>
  );
}

// זוהר שמש רך בראש הדף. שתי הילות גדולות ומטושטשות, בלי קצוות -
// מה שנותן לדף את האוויר במקום רקע כבד.
function Sun() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[520px] overflow-hidden">
      <span
        className="absolute -top-32 right-[-10%] h-[420px] w-[420px] rounded-full opacity-70 blur-[70px]"
        style={{ background: "radial-gradient(circle,#F6E3B8 0%,rgba(246,227,184,0) 70%)" }}
      />
      <span
        className="absolute -top-20 left-[-15%] h-[380px] w-[380px] rounded-full opacity-60 blur-[70px]"
        style={{ background: "radial-gradient(circle,#DFEAE4 0%,rgba(223,234,228,0) 70%)" }}
      />
    </div>
  );
}

// נבט קטן. מצויר כאן ולא מיובא, כדי שלא להוסיף אייקון לחבילה.
function Sprout() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5E7A53" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21V11" />
      <path d="M12 11C12 8 10 6 7 6c0 3 2 5 5 5Z" />
      <path d="M12 13c0-2.5 1.8-4.5 4.5-4.5 0 2.7-2 4.5-4.5 4.5Z" />
    </svg>
  );
}

function Field({
  label, index, hint, value, onChange, placeholder, type = "text", dir, area,
  inputMode, autoComplete, required, error,
}) {
  const base =
    "w-full rounded-2xl border bg-[#FDFBF7] px-4 py-3.5 text-[15.5px] text-[#3B3028] outline-none transition-colors placeholder:text-[#BBAB93] focus:bg-white";
  const skin = error
    ? "border-[#D98B85] focus:border-[#C06A63]"
    : "border-[#E6D9C4] focus:border-[#C9A227]";
  return (
    <label className="block">
      <span className="mb-1.5 flex flex-wrap items-center gap-2 text-[14px] font-bold text-[#3B3028]">
        {index ? (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F6EFDF] text-[11.5px] font-bold text-[#B08D3C]">
            {index}
          </span>
        ) : null}
        {label}
        {required ? (
          <span className="rounded-full bg-[#F6EFDF] px-2 py-0.5 text-[10.5px] font-bold text-[#B08D3C]">
            חובה
          </span>
        ) : null}
      </span>
      {hint ? <span className="mb-2.5 block text-[13px] leading-[1.75] text-[#8A7A64]">{hint}</span> : null}
      {area ? (
        <textarea
          className={`${base} ${skin} min-h-[100px] resize-y leading-[1.8]`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          aria-invalid={error ? "true" : undefined}
        />
      ) : (
        <input
          className={`${base} ${skin}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          type={type}
          dir={dir}
          inputMode={inputMode}
          autoComplete={autoComplete}
          aria-invalid={error ? "true" : undefined}
        />
      )}
      {error ? (
        <span className="mt-1.5 block text-[12.5px] font-bold text-[#B33F3F]">{error}</span>
      ) : null}
    </label>
  );
}

// כל כלל יושב תחת amb-root, ולכן אינו יכול לדלוף לשום מסך אחר במערכת.
function Styles() {
  return (
    <style jsx global>{`
      @keyframes ambCue {
        0%, 100% { transform: translate(-50%, 0); }
        50% { transform: translate(-50%, 7px); }
      }
      .amb-root .amb-cue { animation: ambCue 2200ms ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) {
        .amb-root .amb-cue { animation: none; }
      }
    `}</style>
  );
}
