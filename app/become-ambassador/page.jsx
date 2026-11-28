"use client";

// ============================================================================
//  "להיות שגריר/ה באדמה" - עמוד ההרשמה הציבורי.
//
//  יחידה סגורה: נתיב משלה, אוסף משלה (ambassador_applications), וקובץ
//  אחד שמחזיק את כל הזרימה. היא מייבאת אך ורק את שכבת הנתונים הייעודית
//  שלה, ולכן אינה יכולה לשבור שום מסך או זרימה שקיימים היום במערכת.
//
//  מה נשמר: שם, טלפון, מייל וחמש תשובות. כל פנייה נוחתת כ-"pending"
//  ומחכה להחלטה של המנהלת בלוח הבקרה. אישור שם אינו פותח גישה למערכת -
//  הרשאות הכניסה ממשיכות להינתן אך ורק ברשימת ההרשאות.
//
//  השפה העיצובית: האדמה החמה של הצילום - רועה, עדר, אבן ואור שמש -
//  והזהב של אדמה. התנועה נעשית ב-GSAP, ותמיד כ-from: מצב המנוחה של
//  הדף הוא "הכול גלוי", ולכן גם אם הספרייה לא נטענה כלל לא נשאר
//  ולו אלמנט אחד מוסתר.
// ============================================================================

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowLeft, Check, Ear, Link2, Gem, HeartHandshake, Loader2, ArrowDown, Sparkles,
} from "lucide-react";
import {
  AMBASSADOR_QUESTIONS, saveAmbassadorApplication,
} from "@/lib/crm/ambassadorApplications";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const img = (n) => `${BASE}/assets/event/${n}`;

/* ───────── בדיקת טלפון ישראלי ─────────
   נייד (05X), קווי (02/03/04/08/09) ומספרי 07X. מקבלים רווחים, מקפים
   ו-+972, ומנקים הכול לספרות לפני הבדיקה. */
const normalizePhone = (v) => String(v || "").replace(/[^0-9+]/g, "").replace(/^\+?972/, "0");
const isIsraeliPhone = (v) => {
  const d = normalizePhone(v).replace(/[^0-9]/g, "");
  if (/^05\d{8}$/.test(d)) return true;
  if (/^07\d{8}$/.test(d)) return true;
  if (/^0[23489]\d{7}$/.test(d)) return true;
  return false;
};
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());

const EMPTY = {
  name: "",
  phone: "",
  email: "",
  ...Object.fromEntries(AMBASSADOR_QUESTIONS.map((q) => [q.key, ""])),
};

/* ───────── מה זה להיות שגריר/ה ─────────
   ארבעה דברים, בשפה של אדמה ולא בשפה של תפקיד. */
const ROLE_CARDS = [
  {
    icon: Ear,
    title: "אוזן קשבת",
    body: "לשבת מול מישהו ולשמוע באמת. לא לפתור, לא לייעץ מיד — קודם כול להקשיב.",
  },
  {
    icon: Link2,
    title: "לחבר נקודות",
    body: "לזהות ששני אנשים שאת/ה מכיר/ה בנפרד אולי שייכים זה לזה, ולהעז להגיד את זה.",
  },
  {
    icon: Gem,
    title: "לראות את האיכויות",
    body: "להביא לידי ביטוי את מה שיפה באנשים סביבך, גם כשהם עצמם לא יודעים לנסח את זה.",
  },
  {
    icon: HeartHandshake,
    title: "ללוות ברגישות",
    body: "לדעת מתי לדחוף ומתי לתת מקום. לשמור על הכבוד של כל אחד מהצדדים, תמיד.",
  },
];

export default function BecomeAmbassadorPage() {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);

  const root = useRef(null);
  const formRef = useRef(null);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const scrollToForm = useCallback(() => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  /* ───────── התנועה ─────────
     useLayoutEffect רץ לפני הציור, ולכן ה-from נתפס בלי הבהוב.
     gsap.context אוסף הכול ומנקה את עצמו ביציאה, ו-matchMedia מכבה
     הכול למי שביקש במכשירו להפחית תנועה. */
  useLayoutEffect(() => {
    if (!root.current) return undefined;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context((self) => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          still: "(prefers-reduced-motion: reduce)",
        },
        (context) => {
          if (!context.conditions.motion) return;

          // כניסת הפתיח. טווין אחד על כל שורות הפתיח, בהשהיה מדורגת -
          // פשוט יותר מציר זמן עם מיקומים, ולכן גם פחות מה שיכול להשתבש.
          gsap.from(".hero-photo", { scale: 1.16, duration: 2.2, ease: "power2.out" });
          gsap.from(self.selector(".intro"), {
            y: 22,
            autoAlpha: 0,
            duration: 0.85,
            stagger: 0.14,
            delay: 0.15,
            ease: "power3.out",
          });
          gsap.from(".hero-cue", { autoAlpha: 0, duration: 0.6, delay: 1.15 });

          // התמונה נעה לאט יותר מהדף, ולכן נותנת עומק בלי לגנוב מבט
          gsap.to(".hero-photo", {
            yPercent: 12,
            ease: "none",
            scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
          });

          // כל קטע נכנס כשמגיעים אליו
          self.selector(".reveal").forEach((el) => {
            gsap.from(el, {
              y: 30,
              autoAlpha: 0,
              duration: 0.85,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 88%" },
            });
          });

          // הכרטיסים נכנסים בזה אחר זה
          const cards = self.selector(".role-card");
          if (cards.length) {
            gsap.from(cards, {
              y: 36,
              autoAlpha: 0,
              duration: 0.8,
              stagger: 0.12,
              ease: "power3.out",
              scrollTrigger: { trigger: ".role-grid", start: "top 85%" },
            });
          }

          // שדות הטופס נפתחים ברצף רך
          const fields = self.selector(".form-row");
          if (fields.length) {
            gsap.from(fields, {
              y: 22,
              autoAlpha: 0,
              duration: 0.7,
              stagger: 0.06,
              ease: "power2.out",
              scrollTrigger: { trigger: ".form-card", start: "top 80%" },
            });
          }
        }
      );
    }, root);

    // רשת ביטחון, ובכוונה לא דרך GSAP: אם משום מה אנימציית הפתיח לא
    // הסתיימה, אף שורה ואף כפתור לא יישארו מוסתרים על המסך. הפתיח כולו
    // נמשך פחות משתי שניות, ולכן בדיקה אחת אחרי שלוש מספיקה.
    const guard = window.setTimeout(() => {
      root.current?.querySelectorAll(".intro, .hero-cue").forEach((el) => {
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

  // אחרי מסך התודה התנועה כבר אינה רלוונטית, וטריגרים ישנים שמצביעים
  // על אלמנטים שהוסרו צריכים להתפנות.
  useEffect(() => {
    if (done) ScrollTrigger.getAll().forEach((t) => t.kill());
  }, [done]);

  const submit = async () => {
    setErr("");
    if (form.name.trim().length < 2) return setErr("צריך שם מלא");
    if (!form.phone.trim()) return setErr("צריך מספר טלפון");
    if (!isIsraeliPhone(form.phone)) return setErr("מספר הטלפון לא נראה תקין. למשל 050-0000000");
    if (!form.email.trim()) return setErr("צריך כתובת מייל");
    if (!isEmail(form.email)) return setErr("כתובת המייל לא נראית תקינה");

    setBusy(true);
    try {
      await saveAmbassadorApplication(form);
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErr("השליחה לא הצליחה כרגע. אפשר לנסות שוב בעוד רגע.");
    } finally {
      setBusy(false);
    }
  };

  /* ───────── מסך התודה ───────── */
  if (done) {
    return (
      <div dir="rtl" className="amb-root relative min-h-screen overflow-hidden bg-[#1A120B]">
        <Backdrop />
        <div className="relative mx-auto flex min-h-screen w-full max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
          <Wordmark size={34} />
          <span className="mt-9 flex h-[72px] w-[72px] items-center justify-center rounded-full border border-[#DEB86E]/40 bg-[#DEB86E]/12">
            <Check size={34} strokeWidth={2.2} className="text-[#DEB86E]" />
          </span>
          <h1 className="mt-7 text-[30px] font-bold leading-[1.22] text-[#F6EADA]">
            קיבלנו. תודה שבאת.
          </h1>
          <p className="mt-5 max-w-[30ch] text-[16px] leading-[1.85] text-[#C9B79C]">
            הפנייה שלך הגיעה אלינו, ואנחנו קוראים כל מילה. ניצור איתך קשר בימים הקרובים,
            נכיר, ונספר על ההכשרה ועל איך זה עובד מבפנים.
          </p>
          <p className="mt-8 max-w-[28ch] text-[14px] leading-[1.9] text-[#9C8A73]">
            בינתיים — אם עולה לך שם של מישהו שכדאי שנכיר, שמרי אותו. זה בדיוק מה שנעשה יחד.
          </p>
          <span aria-hidden="true" className="mt-10 h-px w-16 bg-[#DEB86E]/40" />
        </div>
      </div>
    );
  }

  /* ───────── העמוד ───────── */
  return (
    <div dir="rtl" ref={root} className="amb-root min-h-screen bg-[#1A120B]">
      <Styles />

      {/* ════════════════ פתיח ════════════════ */}
      <header className="hero relative min-h-[92vh] overflow-hidden" style={{ minHeight: "92svh" }}>
        <div className="absolute inset-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img("shepherd.jpg")}
            alt=""
            aria-hidden="true"
            className="hero-photo absolute inset-0 h-[115%] w-full object-cover"
          />
          {/* הצבע של הדף: שכבת זהב חמה על הצילום, ואחריה הכהיה שמחזירה
              לטקסט את הקריאוּת. בלי השכבה הראשונה הצילום אפור ומרוחק. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 mix-blend-soft-light"
            style={{ background: "linear-gradient(160deg,#F0CE86 0%,#C98A3C 48%,#6B3B1B 100%)" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(120% 85% at 50% 32%, rgba(26,18,11,0.26) 0%, rgba(26,18,11,0.62) 62%, rgba(26,18,11,0.9) 100%)," +
                "linear-gradient(to bottom, rgba(26,18,11,0.5) 0%, rgba(26,18,11,0.18) 38%, rgba(26,18,11,0.82) 86%, #1A120B 100%)",
            }}
          />
        </div>

        <div className="relative mx-auto flex min-h-[92vh] w-full max-w-xl flex-col items-center justify-center px-6 pb-24 pt-16 text-center" style={{ minHeight: "92svh" }}>
          <span className="hero-mark intro">
            <Wordmark size={32} />
          </span>

          <p className="hero-eyebrow intro mt-8 text-[12.5px] font-bold tracking-[0.26em] text-[#DEB86E]">
            מאגר השידוכים לחוות ולגבעות
          </p>

          <h1
            className="hero-title intro mt-4 text-balance text-[40px] font-bold leading-[1.1] text-[#F6EADA]"
            style={{ textShadow: "0 2px 26px rgba(20,12,6,0.6)" }}
          >
            להיות שגריר/ה
            <br />
            <span className="text-[#DEB86E]">באדמה</span>
          </h1>

          <p
            className="hero-sub intro mt-6 max-w-[30ch] text-balance text-[17px] leading-[1.85] text-[#E2D2BC]"
            style={{ textShadow: "0 2px 16px rgba(20,12,6,0.7)" }}
          >
            לא צריך להיות מומחה גדול.
            <br />
            צריך להיות מישהו שאנשים מספרים לו דברים.
          </p>

          {/* transition-colors ולא transition: המעבר הגורף של Tailwind כולל
              גם opacity וגם transform, ואלה בדיוק מה ש-GSAP כותב בכל פריים.
              שתי מערכות שמנייעות את אותה תכונה נלחמות זו בזו, והכפתור נתקע
              בתחילת האנימציה. הצבע נשאר עם מעבר רך, והתנועה נשארת ל-GSAP. */}
          <button
            onClick={scrollToForm}
            className="hero-cta intro mt-10 inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-full bg-[#DEB86E] px-10 text-[17px] font-bold text-[#2A1C0F] shadow-[0_20px_46px_-16px_rgba(222,184,110,0.75)] transition-colors hover:bg-[#EDCB85] active:scale-[0.97]"
          >
            אני רוצה להצטרף <ArrowLeft size={19} strokeWidth={2.4} />
          </button>

          <span aria-hidden="true" className="hero-cue amb-cue absolute bottom-8 left-1/2 -translate-x-1/2 text-[#DEB86E]/70">
            <ArrowDown size={21} strokeWidth={2.2} />
          </span>
        </div>
      </header>

      {/* ════════════════ מה זה להיות שגריר/ה ════════════════ */}
      <section className="relative bg-[#1A120B] px-6 pb-20 pt-4">
        <div className="mx-auto w-full max-w-xl">
          <p className="reveal text-center text-[12.5px] font-bold tracking-[0.24em] text-[#B08D52]">
            התפקיד
          </p>
          <h2 className="reveal mt-4 text-center text-[30px] font-bold leading-[1.24] text-[#F6EADA]">
            מה זה בעצם
            <br />
            <span className="text-[#DEB86E]">להיות שגריר/ה</span>
          </h2>
          <p className="reveal mx-auto mt-6 max-w-[34ch] text-center text-[16px] leading-[1.9] text-[#C9B79C]">
            שגריר/ה באדמה הוא לא מקצוע ולא תואר. זה מישהו שרואה את האנשים סביבו,
            שם לב מי מחפש, ויודע לעשות את הצעד הקטן והאמיץ שמחבר בין שניים.
          </p>

          <div className="role-grid mt-10 grid gap-3.5">
            {ROLE_CARDS.map(({ icon: Icon, title, body }) => (
              <article
                key={title}
                className="role-card rounded-[26px] border border-[#DEB86E]/16 bg-[#241A11] p-6 transition-colors hover:border-[#DEB86E]/35"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DEB86E]/25 bg-[#DEB86E]/10">
                  <Icon size={22} strokeWidth={1.7} className="text-[#DEB86E]" />
                </span>
                <h3 className="mt-5 text-[19px] font-bold text-[#F6EADA]">{title}</h3>
                <p className="mt-2.5 text-[15px] leading-[1.85] text-[#B9A68E]">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════ ואם אני לא מומחה ════════════════ */}
      <section className="relative overflow-hidden border-y border-[#DEB86E]/15 bg-[#241A11] px-6 py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: `url(${img("flock.jpg")})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
        <div className="relative mx-auto w-full max-w-xl text-center">
          <span className="reveal mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#DEB86E]/30 bg-[#DEB86E]/10">
            <Sparkles size={19} strokeWidth={1.8} className="text-[#DEB86E]" />
          </span>
          <h2 className="reveal mt-6 text-[27px] font-bold leading-[1.3] text-[#F6EADA]">
            ואם אני עדיין לא יודע/ת איך עושים את זה?
          </h2>
          <p className="reveal mx-auto mt-6 max-w-[34ch] text-[16px] leading-[1.95] text-[#C9B79C]">
            אז את/ה בדיוק במקום הנכון. אף אחד לא נולד שדכן, ואף אחד כאן לא מצפה ממך
            להגיע עם ניסיון. יש הכשרה, יש ליווי, ויש מרחב שלם של אנשים שעושים את זה
            יחד — ולומדים זה מזה תוך כדי.
          </p>
          <p className="reveal mx-auto mt-5 max-w-[32ch] text-[15px] leading-[1.9] text-[#9C8A73]">
            מה שצריך להביא זה לב פתוח, שיקול דעת, והרצון להיות מהאנשים שעושים טוב בשקט.
          </p>
        </div>
      </section>

      {/* ════════════════ הטופס ════════════════ */}
      <section ref={formRef} className="relative bg-[#F7F1E7] px-5 py-16">
        <div className="mx-auto w-full max-w-xl">
          <div className="text-center">
            <p className="reveal text-[12.5px] font-bold tracking-[0.24em] text-[#A8763A]">
              הרשמה
            </p>
            <h2 className="reveal mt-4 text-[30px] font-bold leading-[1.24] text-[#3A2A1A]">
              נשמח להכיר אותך
            </h2>
            <p className="reveal mx-auto mt-4 max-w-[32ch] text-[15.5px] leading-[1.85] text-[#7C6A55]">
              כמה פרטים וכמה שאלות. אין תשובות נכונות — אנחנו באמת רוצים לדעת מי את/ה.
            </p>
          </div>

          <div className="form-card mt-9 rounded-[30px] border border-[#E2D3BC] bg-white p-6 shadow-[0_26px_60px_-30px_rgba(58,42,26,0.45)] sm:p-8">
            <div className="form-row">
              <Field
                label="שם מלא"
                value={form.name}
                onChange={(v) => set({ name: v })}
                placeholder="איך קוראים לך?"
                autoComplete="name"
              />
            </div>
            <div className="form-row mt-4">
              <Field
                label="מספר טלפון"
                value={form.phone}
                onChange={(v) => set({ phone: v })}
                placeholder="050-0000000"
                type="tel"
                dir="ltr"
                inputMode="numeric"
                autoComplete="tel"
              />
            </div>
            <div className="form-row mt-4">
              <Field
                label="כתובת מייל"
                value={form.email}
                onChange={(v) => set({ email: v })}
                placeholder="name@example.com"
                type="email"
                dir="ltr"
                inputMode="email"
                autoComplete="email"
              />
            </div>

            <div className="form-row mt-9 flex items-center gap-3">
              <span aria-hidden="true" className="h-px flex-1 bg-[#E2D3BC]" />
              <span className="text-[12px] font-bold tracking-[0.18em] text-[#A8763A]">
                שאלות היכרות
              </span>
              <span aria-hidden="true" className="h-px flex-1 bg-[#E2D3BC]" />
            </div>

            {AMBASSADOR_QUESTIONS.map((q, i) => (
              <div key={q.key} className="form-row mt-6">
                <Field
                  label={q.label}
                  index={i + 1}
                  hint={q.prompt}
                  value={form[q.key]}
                  onChange={(v) => set({ [q.key]: v })}
                  placeholder={q.placeholder}
                  area
                />
              </div>
            ))}

            {err && (
              <p className="mt-6 rounded-2xl border border-[#E8C4C0] bg-[#FBEDEC] px-4 py-3 text-[13.5px] font-bold text-[#B33F3F]">
                {err}
              </p>
            )}

            <button
              onClick={submit}
              disabled={busy}
              className="mt-7 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#8A4A3C] text-[17px] font-bold text-white shadow-[0_18px_38px_-16px_rgba(138,74,60,0.8)] transition hover:bg-[#6E3A2E] active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 size={19} className="animate-spin" /> שולח/ת…
                </>
              ) : (
                <>
                  שליחת הפנייה <ArrowLeft size={19} strokeWidth={2.4} />
                </>
              )}
            </button>

            <p className="mt-4 text-center text-[12.5px] leading-[1.8] text-[#9B8A73]">
              הפרטים נשמרים אצלנו בלבד, ומשמשים רק כדי ליצור איתך קשר.
            </p>
          </div>
        </div>
      </section>

      {/* ════════════════ חתימה ════════════════ */}
      <footer className="bg-[#1A120B] px-6 py-14 text-center">
        <Wordmark size={26} />
        <p className="mt-5 text-[13px] leading-[1.9] text-[#7E6E5A]">
          אדמה · מאגר השידוכים לחוות ולגבעות
        </p>
      </footer>
    </div>
  );
}

/* ───────────────────────── חלקים ───────────────────────── */

// הלוגו של אדמה, באותו זהב שבעיצוב המודפס. טקסט ולא תמונה, ולכן הוא
// חד בכל גודל מסך ואינו מוסיף שום קובץ להורדה.
function Wordmark({ size = 32 }) {
  return (
    <span className="mx-auto flex w-fit flex-col items-center">
      <span
        className="font-bold leading-none text-[#DEB86E]"
        style={{
          fontSize: size,
          letterSpacing: "0.14em",
          // הריווח בין האותיות מוסיף רווח אחרי האות האחרונה, ובעברית
          // הוא נופל משמאל. ריפוד זהה מימין מחזיר את המילה למרכז.
          paddingInlineStart: "0.14em",
          textShadow: "0 2px 18px rgba(20,12,6,0.7)",
        }}
      >
        אדמה
      </span>
      <span aria-hidden="true" className="mt-2.5 h-px w-12 bg-[#DEB86E]/60" />
    </span>
  );
}

// רקע למסך התודה: אותו צילום, אותה שכבת זהב, בלי שום תנועה.
function Backdrop() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={img("shepherd.jpg")} alt="" className="h-full w-full object-cover" />
      <div
        className="absolute inset-0 mix-blend-soft-light"
        style={{ background: "linear-gradient(160deg,#F0CE86 0%,#C98A3C 48%,#6B3B1B 100%)" }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 40%, rgba(26,18,11,0.6) 0%, rgba(26,18,11,0.88) 60%, #1A120B 100%)",
        }}
      />
    </div>
  );
}

function Field({ label, index, hint, value, onChange, placeholder, type = "text", dir, area, inputMode, autoComplete }) {
  const base =
    "w-full rounded-2xl border border-[#E2D3BC] bg-[#FDFAF5] px-4 py-3.5 text-[15.5px] text-[#3A2A1A] outline-none transition placeholder:text-[#BBA88F] focus:border-[#C9A35B] focus:bg-white focus:ring-4 focus:ring-[#DEB86E]/15";
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-2 text-[14px] font-bold text-[#3A2A1A]">
        {index ? (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8A4A3C] text-[11.5px] font-bold text-white">
            {index}
          </span>
        ) : null}
        {label}
      </span>
      {hint ? (
        <span className="mb-2.5 block text-[13px] leading-[1.75] text-[#8A7A64]">{hint}</span>
      ) : null}
      {area ? (
        <textarea
          className={`${base} min-h-[104px] resize-y leading-[1.8]`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
        />
      ) : (
        <input
          className={base}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          type={type}
          dir={dir}
          inputMode={inputMode}
          autoComplete={autoComplete}
        />
      )}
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
      .amb-root .amb-cue {
        animation: ambCue 2200ms ease-in-out infinite;
      }
      @media (prefers-reduced-motion: reduce) {
        .amb-root .amb-cue { animation: none; }
      }
    `}</style>
  );
}
