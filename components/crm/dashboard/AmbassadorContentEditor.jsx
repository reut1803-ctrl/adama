"use client";

// עריכת כל הטקסטים של עמוד השגרירים, מלוח הבקרה.
//
// כל מה שכתוב בעמוד הציבורי נערך כאן: הכותרות, השאלות והתשובות,
// שאלות הטופס, מה שדה חובה, ומסך התודה. שדה שנמחק עד הסוף חוזר
// לניסוח המובנה, ולכן אי אפשר לרוקן את העמוד בטעות.
//
// השאלות נשמרות עם מפתח קבוע. שינוי ניסוח אינו נוגע בפניות שכבר
// התקבלו, והן ממשיכות להיקרא בדיוק כמו קודם.

import { useEffect, useState } from "react";
import {
  PencilLine, ChevronDown, Plus, Trash2, ArrowUp, ArrowDown, Loader2, Check, AlertTriangle, RotateCcw,
} from "lucide-react";
import { useCrmStore } from "@/lib/crm/store";
import {
  DEFAULT_CONTENT, loadAmbassadorContent, saveAmbassadorContent, newQuestionKey,
} from "@/lib/crm/ambassadorContent";

const TEXT_GROUPS = [
  {
    title: "הפתיח",
    fields: [
      ["eyebrow", "שורה עליונה קטנה"],
      ["title", "כותרת ראשית"],
      ["titleAccent", "המשך הכותרת (בצבע)"],
      ["sub", "משפט הפתיחה", true],
      ["cta", "כיתוב הכפתור"],
    ],
  },
  {
    title: "קטע השאלות והתשובות",
    fields: [
      ["qaEyebrow", "שורה עליונה קטנה"],
      ["qaTitle", "כותרת"],
      ["qaTitleAccent", "המשך הכותרת (בצבע)"],
    ],
  },
  {
    title: "המילה למי שחושש/ת",
    fields: [
      ["calmTitle", "כותרת"],
      ["calmBody", "הפסקה", true],
      ["calmNote", "שורת הסיום", true],
    ],
  },
  {
    title: "הטופס",
    fields: [
      ["formEyebrow", "שורה עליונה קטנה"],
      ["formTitle", "כותרת"],
      ["formSub", "משפט הסבר", true],
      ["labelName", "כיתוב שדה השם"],
      ["labelPhone", "כיתוב שדה הטלפון"],
      ["labelEmail", "כיתוב שדה המייל"],
      ["questionsDivider", "כותרת מפרידה לפני השאלות"],
      ["submit", "כיתוב כפתור השליחה"],
      ["privacy", "שורת הפרטיות", true],
    ],
  },
  {
    title: "מסך התודה",
    fields: [
      ["doneTitle", "כותרת"],
      ["doneBody", "הפסקה", true],
      ["doneNote", "שורת הסיום", true],
    ],
  },
];

export default function AmbassadorContentEditor() {
  const role = useCrmStore((s) => s.role);
  const showToast = useCrmStore((s) => s.showToast);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open || draft) return;
    let alive = true;
    (async () => {
      const { content, blocked: b } = await loadAmbassadorContent();
      if (!alive) return;
      setBlocked(b);
      setDraft(content);
    })();
    return () => {
      alive = false;
    };
  }, [open, draft]);

  if (role !== "admin") return null;

  const set = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved(false);
  };

  const save = async () => {
    if (!draft || busy) return;
    setBusy(true);
    setErr("");
    try {
      const next = await saveAmbassadorContent(draft);
      setDraft(next);
      setSaved(true);
      showToast("הטקסטים של עמוד השגרירים נשמרו");
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      setErr(`השמירה נכשלה: ${e?.code || ""} ${e?.message || String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  /* ---- רשימת השאלות והתשובות ---- */
  const qa = draft?.qa || [];
  const setQa = (list) => set({ qa: list });
  const moveQa = (i, by) => {
    const j = i + by;
    if (j < 0 || j >= qa.length) return;
    const list = [...qa];
    [list[i], list[j]] = [list[j], list[i]];
    setQa(list);
  };

  /* ---- רשימת שאלות הטופס ---- */
  const questions = draft?.questions || [];
  const setQuestions = (list) => set({ questions: list });
  const moveQuestion = (i, by) => {
    const j = i + by;
    if (j < 0 || j >= questions.length) return;
    const list = [...questions];
    [list[i], list[j]] = [list[j], list[i]];
    setQuestions(list);
  };

  const requiredCount =
    3 + questions.filter((q) => q.required).length; // שם, טלפון, מייל ועוד

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-[#CCBDAB] bg-[#FBF7F1]">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-right"
      >
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#3A2E26]">
          <PencilLine size={15} className="text-[#844442]" /> עריכת הטקסטים והשאלות בעמוד
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-[#A2937F] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="border-t border-[#E8DCCB] px-3.5 pb-4 pt-3">
          {!draft ? (
            <p className="py-6 text-center text-[12.5px] text-[#7C6E60]">טוען…</p>
          ) : (
            <>
              {blocked && (
                <div className="mb-3 flex items-start gap-2 rounded-2xl border-2 border-[#C24545] bg-red-50 px-3 py-2.5">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#C24545]" />
                  <p className="text-[12px] font-semibold leading-relaxed text-[#C24545]">
                    הקריאה לאוסף
                    <span className="font-bold"> ambassador_settings </span>
                    נחסמה. עד שכללי האבטחה יפורסמו ב-Firebase, העמוד יציג את הניסוחים
                    המובנים ושינויים כאן לא יישמרו.
                  </p>
                </div>
              )}

              <p className="mb-3 rounded-xl bg-[#F5EFE6] px-3 py-2 text-[11.5px] leading-relaxed text-[#7C6E60]">
                שדה שתמחקי עד הסוף יחזור לניסוח המובנה. כרגע יש
                <span className="font-bold"> {requiredCount} </span>
                שדות חובה בטופס.
              </p>

              {/* ---------- שאלות ותשובות בעמוד ---------- */}
              <Section title="שאלות ותשובות בעמוד">
                {qa.map((item, i) => (
                  <Row
                    key={i}
                    index={i}
                    total={qa.length}
                    onUp={() => moveQa(i, -1)}
                    onDown={() => moveQa(i, 1)}
                    onRemove={() => setQa(qa.filter((_, j) => j !== i))}
                  >
                    <SField
                      label="השאלה"
                      value={item.q}
                      onChange={(v) => setQa(qa.map((x, j) => (j === i ? { ...x, q: v } : x)))}
                      placeholder="מה זה אומר להיות שגריר/ה?"
                    />
                    <SField
                      label="התשובה"
                      value={item.a}
                      onChange={(v) => setQa(qa.map((x, j) => (j === i ? { ...x, a: v } : x)))}
                      placeholder="תשובה קצרה ומחברת"
                      area
                    />
                  </Row>
                ))}
                <AddButton onClick={() => setQa([...qa, { q: "", a: "" }])}>
                  הוספת שאלה ותשובה
                </AddButton>
              </Section>

              {/* ---------- שאלות הטופס ---------- */}
              <Section title="שאלות ההיכרות בטופס">
                {questions.map((q, i) => (
                  <Row
                    key={q.key}
                    index={i}
                    total={questions.length}
                    badge={q.required ? "חובה" : null}
                    onUp={() => moveQuestion(i, -1)}
                    onDown={() => moveQuestion(i, 1)}
                    onRemove={() => setQuestions(questions.filter((_, j) => j !== i))}
                  >
                    <SField
                      label="כותרת השאלה"
                      value={q.label}
                      onChange={(v) =>
                        setQuestions(questions.map((x, j) => (j === i ? { ...x, label: v } : x)))
                      }
                      placeholder="מעגל ההיכרות"
                    />
                    <SField
                      label="הניסוח המלא"
                      value={q.prompt}
                      onChange={(v) =>
                        setQuestions(questions.map((x, j) => (j === i ? { ...x, prompt: v } : x)))
                      }
                      placeholder="השאלה כפי שהיא מופיעה מעל תיבת הכתיבה"
                      area
                    />
                    <SField
                      label="טקסט רקע בתיבה"
                      value={q.placeholder}
                      onChange={(v) =>
                        setQuestions(questions.map((x, j) => (j === i ? { ...x, placeholder: v } : x)))
                      }
                      placeholder="רמז קצר בתוך התיבה"
                    />
                    <label className="mt-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={q.required === true}
                        onChange={(e) =>
                          setQuestions(
                            questions.map((x, j) => (j === i ? { ...x, required: e.target.checked } : x))
                          )
                        }
                        className="h-4 w-4 accent-[#844442]"
                      />
                      <span className="text-[12.5px] font-semibold text-[#3A2E26]">
                        שדה חובה — אי אפשר לשלוח בלי לענות
                      </span>
                    </label>
                  </Row>
                ))}
                <AddButton
                  onClick={() =>
                    setQuestions([
                      ...questions,
                      { key: newQuestionKey(questions), label: "", prompt: "", placeholder: "", required: false },
                    ])
                  }
                >
                  הוספת שאלה לטופס
                </AddButton>
                <p className="mt-2 text-[11px] leading-relaxed text-[#A2937F]">
                  שאלה בלי כותרת לא תופיע בעמוד. מחיקת שאלה אינה מוחקת תשובות שכבר התקבלו —
                  הן ימשיכו להופיע בתיבת הפניות.
                </p>
              </Section>

              {/* ---------- שאר הטקסטים ---------- */}
              {TEXT_GROUPS.map((g) => (
                <Section key={g.title} title={g.title}>
                  {g.fields.map(([key, label, area]) => (
                    <SField
                      key={key}
                      label={label}
                      value={draft[key] || ""}
                      onChange={(v) => set({ [key]: v })}
                      placeholder={DEFAULT_CONTENT[key]}
                      area={area}
                    />
                  ))}
                </Section>
              ))}

              {err && (
                <p className="mt-3 rounded-xl bg-[#FBEDEC] px-3 py-2 text-[12px] font-semibold text-[#C24545]">
                  {err}
                </p>
              )}

              <button
                onClick={save}
                disabled={busy}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#844442] py-3 text-[14px] font-bold text-white transition active:scale-[0.98] disabled:opacity-45"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : saved ? <Check size={16} /> : null}
                {busy ? "שומרת…" : saved ? "נשמר" : "שמירת הטקסטים"}
              </button>

              <button
                onClick={() => {
                  setDraft({ ...DEFAULT_CONTENT });
                  setSaved(false);
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#D9CBB8] bg-white py-2.5 text-[12.5px] font-semibold text-[#7C6E60] transition active:scale-[0.99]"
              >
                <RotateCcw size={14} /> חזרה לניסוחים המקוריים
              </button>
              <p className="mt-1.5 text-center text-[11px] text-[#A2937F]">
                מחזיר את כל השדות כאן למקור. נכנס לתוקף רק אחרי שמירה.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── חלקי העורך ───────────────────────── */

function Section({ title, children }) {
  return (
    <section className="mt-4">
      <h4 className="mb-2 text-[12px] font-bold tracking-wide text-[#5E5048]">{title}</h4>
      {children}
    </section>
  );
}

function Row({ index, total, badge, onUp, onDown, onRemove, children }) {
  return (
    <div className="mb-2 rounded-2xl border border-[#D9CBB8] bg-[#FDFBF8] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#844442] text-[11px] font-bold text-white">
            {index + 1}
          </span>
          {badge ? (
            <span className="rounded-full bg-[#FDF6E7] px-2 py-0.5 text-[10px] font-bold text-[#7A5A18]">
              {badge}
            </span>
          ) : null}
        </span>
        <span className="flex items-center gap-1">
          <IconBtn label="הזזה למעלה" onClick={onUp} disabled={index === 0}>
            <ArrowUp size={13} />
          </IconBtn>
          <IconBtn label="הזזה למטה" onClick={onDown} disabled={index === total - 1}>
            <ArrowDown size={13} />
          </IconBtn>
          <IconBtn label="מחיקה" onClick={onRemove} danger>
            <Trash2 size={13} />
          </IconBtn>
        </span>
      </div>
      {children}
    </div>
  );
}

function IconBtn({ children, label, onClick, disabled, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-lg border border-[#D9CBB8] bg-white transition active:scale-95 disabled:opacity-35 ${
        danger ? "text-[#C24545]" : "text-[#7C6E60]"
      }`}
    >
      {children}
    </button>
  );
}

function AddButton({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#D9CBB8] py-2.5 text-[12.5px] font-bold text-[#844442] transition active:scale-[0.99]"
    >
      <Plus size={15} strokeWidth={2.5} /> {children}
    </button>
  );
}

function SField({ label, value, onChange, placeholder, area }) {
  const cls =
    "w-full rounded-xl border border-[#CCBDAB] bg-white px-3 py-2 text-[13px] leading-relaxed text-[#3A2E26] outline-none transition placeholder:text-[#BCAC97] focus:border-[#844442]";
  return (
    <label className="mt-2 block first:mt-0">
      <span className="mb-1 block text-[11.5px] font-semibold text-[#5E5048]">{label}</span>
      {area ? (
        <textarea className={`${cls} min-h-[66px]`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <input className={cls} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      )}
    </label>
  );
}
