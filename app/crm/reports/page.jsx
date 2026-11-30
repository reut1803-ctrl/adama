"use client";

// ============================================================================
//  דיווחי שגרירים - מסך קריאה מרוכז.
//
//  המסך הזה אינו כותב דבר ואינו יוצר שום אוסף. הוא קורא את מה שכבר
//  נשמר היום בשתי הזרימות הקיימות, ומרכז אותן במקום אחד:
//
//    עדכון אחרי שיחה  ->  candidates/{id}.contactUpdates[]
//                         { id, at, text, byName, byEmail }
//                         מקושר למועמד/ת דרך המסמך שעליו הוא יושב,
//                         ולשגריר/ה דרך byEmail ו-byName.
//
//    סיכום חודשי      ->  telemetry/{email}.monthlyReflections[YYYY-MM]
//                         { month, answers, byName, updatedAt }
//                         מקושר לשגריר/ה דרך מזהה המסמך, ולתקופה דרך
//                         מפתח החודש.
//
//  שתי הרשימות כבר נטענות לחנות בזמן אמת (candidates ו-telemetry), ולכן
//  המסך הזה הוא נגזרת שלהן בלבד: אין קריאה חדשה לשרת, אין מנוי נוסף,
//  ואין שום דרך שהוא ישבור זרימה קיימת.
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardList, MessageCircle, CalendarDays, Search, X, ChevronLeft, User, Inbox, RotateCcw,
} from "lucide-react";
import { useCrmStore, allowlistEmail, normalizeEmail } from "@/lib/crm/store";
import { updatesOf, monthKey, monthLabel, REFLECTION_QUESTIONS } from "@/lib/crm/ambassadorHub";
import { useBackToClose } from "@/lib/crm/useBackToClose";

const ALL = "__all__";

/* ───────── עזרי תצוגה ───────── */

const dateOf = (iso) => {
  try {
    return new Date(iso).toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return "";
  }
};
const timeOf = (iso) => {
  try {
    return new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
};
const monthOfIso = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : monthKey(d);
};

/** "לפני יומיים" וכדומה. שפה אנושית במקום תאריך יבש בראש הכרטיס. */
function ago(iso) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days <= 0) return "היום";
  if (days === 1) return "אתמול";
  if (days < 7) return `לפני ${days} ימים`;
  if (days < 31) {
    const w = Math.floor(days / 7);
    return w === 1 ? "לפני שבוע" : `לפני ${w} שבועות`;
  }
  const m = Math.floor(days / 30);
  return m === 1 ? "לפני חודש" : `לפני ${m} חודשים`;
}

export default function AmbassadorReportsPage() {
  const role = useCrmStore((s) => s.role);
  const candidates = useCrmStore((s) => s.candidates);
  const candidatesLoaded = useCrmStore((s) => s.candidatesLoaded);
  const telemetry = useCrmStore((s) => s.telemetry);
  const authAllowlist = useCrmStore((s) => s.authAllowlist);

  const [tab, setTab] = useState("calls"); // calls | monthly
  const [who, setWho] = useState(ALL);
  const [when, setWhen] = useState(ALL);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(null);

  // telemetry מגיע בלי דגל טעינה משלו. כדי שלא יהבהב "אין דיווחים" לפני
  // שהוא הגיע, נותנים לו חלון חסד קצר אחרי הטעינה הראשונה.
  const [grace, setGrace] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setGrace(false), 1400);
    return () => window.clearTimeout(t);
  }, []);

  /* ───────── שם השגריר/ה לפי המייל, כשלא נשמר שם ───────── */
  const nameByEmail = useMemo(() => {
    const m = new Map();
    (authAllowlist || []).forEach((e) => {
      const email = allowlistEmail(e);
      if (email) m.set(email, e.name || email);
    });
    return m;
  }, [authAllowlist]);

  const ambassadorName = (byName, byEmail) => {
    const n = String(byName || "").trim();
    if (n) return n;
    const email = normalizeEmail(byEmail);
    return nameByEmail.get(email) || email || "לא ידוע";
  };

  /* ───────── עדכוני שיחה ───────── */
  const calls = useMemo(() => {
    const out = [];
    (candidates || []).forEach((c) => {
      updatesOf(c).forEach((u) => {
        out.push({
          kind: "call",
          id: `${c.id}:${u.id || u.at}`,
          at: u.at || "",
          text: String(u.text || ""),
          byEmail: normalizeEmail(u.byEmail),
          byName: u.byName || "",
          candidateId: c.id,
          candidateName: c.name || "",
        });
      });
    });
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }, [candidates]);

  /* ───────── סיכומים חודשיים ───────── */
  const monthlies = useMemo(() => {
    const out = [];
    Object.entries(telemetry || {}).forEach(([email, entry]) => {
      const map = entry?.monthlyReflections;
      if (!map || typeof map !== "object") return;
      Object.values(map).forEach((r) => {
        if (!r || typeof r !== "object") return;
        out.push({
          kind: "monthly",
          id: `${email}:${r.month}`,
          month: r.month || "",
          at: r.updatedAt || "",
          answers: r.answers && typeof r.answers === "object" ? r.answers : {},
          byEmail: normalizeEmail(email),
          byName: r.byName || "",
        });
      });
    });
    return out.sort(
      (a, b) => String(b.month).localeCompare(String(a.month)) || String(b.at).localeCompare(String(a.at))
    );
  }, [telemetry]);

  const source = tab === "calls" ? calls : monthlies;

  /* ───────── אפשרויות הסינון, מתוך הנתונים עצמם ───────── */
  const people = useMemo(() => {
    const m = new Map();
    source.forEach((r) => {
      const key = r.byEmail || r.byName || "?";
      if (!m.has(key)) m.set(key, ambassadorName(r.byName, r.byEmail));
    });
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], "he"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, nameByEmail]);

  const months = useMemo(() => {
    const s = new Set();
    source.forEach((r) => {
      const k = tab === "calls" ? monthOfIso(r.at) : r.month;
      if (k) s.add(k);
    });
    return [...s].sort().reverse();
  }, [source, tab]);

  // מסנן שמצביע על ערך שאינו קיים בלשונית הנוכחית היה מרוקן את המסך
  useEffect(() => {
    if (who !== ALL && !people.some(([k]) => k === who)) setWho(ALL);
    if (when !== ALL && !months.includes(when)) setWhen(ALL);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, people, months]);

  /* ───────── הסינון עצמו ───────── */
  const needle = q.trim().toLowerCase();
  const rows = useMemo(
    () =>
      source.filter((r) => {
        if (who !== ALL && (r.byEmail || r.byName || "?") !== who) return false;
        if (when !== ALL) {
          const k = r.kind === "call" ? monthOfIso(r.at) : r.month;
          if (k !== when) return false;
        }
        if (!needle) return true;
        const hay = [
          ambassadorName(r.byName, r.byEmail),
          r.candidateName,
          r.text,
          ...(r.answers ? Object.values(r.answers) : []),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(needle);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, who, when, needle, nameByEmail]
  );

  const filtered = who !== ALL || when !== ALL || needle.length > 0;
  const clearFilters = () => {
    setWho(ALL);
    setWhen(ALL);
    setQ("");
  };

  if (role !== "admin") {
    return <p className="px-4 py-10 text-center text-sm text-[#7C6E60]">אזור זה זמין למנהלת בלבד</p>;
  }

  const loading = !candidatesLoaded || (tab === "monthly" && monthlies.length === 0 && grace);

  return (
    <div className="px-4 py-6">
      <Link
        href="/crm/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-[#844442]"
      >
        <ChevronLeft size={15} className="rotate-180" /> חזרה ללוח הבקרה
      </Link>

      <h1 className="flex items-center gap-2 text-xl font-bold text-[#3A2E26]">
        <ClipboardList size={20} /> דיווחי שגרירים
      </h1>
      <p className="mt-1 text-[13px] leading-relaxed text-[#7C6E60]">
        כל מה שהצוות מדווח, במקום אחד. המסך קורא בלבד — שום דבר כאן אינו משנה נתונים.
      </p>

      {/* ───── לשוניות ───── */}
      <div className="mt-4 flex rounded-2xl border border-[#CCBDAB] bg-white p-1" role="tablist">
        {[
          ["calls", "עדכוני שיחה", MessageCircle, calls.length],
          ["monthly", "סיכומים חודשיים", CalendarDays, monthlies.length],
        ].map(([id, label, Icon, n]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-bold transition ${
              tab === id ? "bg-[#844442] text-white shadow-sm" : "text-[#844442]"
            }`}
          >
            <Icon size={15} strokeWidth={1.9} />
            <span className="truncate">{label}</span>
            {n > 0 && (
              <span
                className={`rounded-full px-1.5 text-[11px] ${
                  tab === id ? "bg-white/20 text-white" : "bg-[#F5EFE6] text-[#7C6E60]"
                }`}
              >
                {n}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ───── סינון ───── */}
      <div className="mt-3 space-y-2">
        <label className="relative block">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#A2937F]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tab === "calls" ? "חיפוש בשם שגריר/ה, מועמד/ת או בתוכן" : "חיפוש בשם שגריר/ה או בתוכן"}
            className="min-h-[46px] w-full rounded-2xl border border-[#CCBDAB] bg-white pr-9 pl-3 text-[13px] text-[#3A2E26] outline-none transition placeholder:text-[#BCAC97] focus:border-[#844442]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <Select value={who} onChange={setWho} label="שגריר/ה">
            <option value={ALL}>כל השגרירים</option>
            {people.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
          <Select value={when} onChange={setWhen} label="חודש">
            <option value={ALL}>כל החודשים</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </Select>
        </div>

        {filtered && (
          <button
            onClick={clearFilters}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#F5EFE6] text-[12px] font-semibold text-[#7C6E60] transition active:scale-[0.99]"
          >
            <RotateCcw size={13} /> ניקוי הסינון · {rows.length} מתוך {source.length}
          </button>
        )}
      </div>

      {/* ───── הרשימה ───── */}
      <div className="mt-4 space-y-2.5">
        {loading ? (
          <Skeleton />
        ) : rows.length === 0 ? (
          <Empty tab={tab} filtered={filtered} onClear={clearFilters} />
        ) : (
          rows.map((r) =>
            r.kind === "call" ? (
              <CallCard key={r.id} row={r} name={ambassadorName(r.byName, r.byEmail)} onOpen={() => setOpen(r)} />
            ) : (
              <MonthlyCard key={r.id} row={r} name={ambassadorName(r.byName, r.byEmail)} onOpen={() => setOpen(r)} />
            )
          )
        )}
      </div>

      {open && (
        <ReportModal
          row={open}
          name={ambassadorName(open.byName, open.byEmail)}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/* ───────────────────────── חלקי המסך ───────────────────────── */

function Select({ value, onChange, label, children }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className="min-h-[46px] w-full rounded-2xl border border-[#CCBDAB] bg-white px-3 text-[13px] font-semibold text-[#3A2E26] outline-none transition focus:border-[#844442]"
      >
        {children}
      </select>
    </label>
  );
}

function Chip({ icon: Icon, children, tone = "sand" }) {
  const skin =
    tone === "clay"
      ? "bg-[#F6EAE8] text-[#844442]"
      : tone === "green"
      ? "bg-[#E4EDE6] text-[#3F5A48]"
      : "bg-[#F5EFE6] text-[#7C6E60]";
  return (
    <span className={`inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${skin}`}>
      {Icon ? <Icon size={12} className="shrink-0" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

function CardShell({ onOpen, children, label }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className="block w-full rounded-3xl border border-[#CCBDAB] bg-white p-4 text-right shadow-[0_2px_10px_rgba(58,51,53,0.05)] transition active:scale-[0.99]"
    >
      {children}
    </button>
  );
}

function CallCard({ row, name, onOpen }) {
  return (
    <CardShell onOpen={onOpen} label={`פתיחת העדכון של ${name} על ${row.candidateName}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip icon={User} tone="clay">
          {name}
        </Chip>
        {row.candidateName ? <Chip>{row.candidateName}</Chip> : null}
      </div>
      <p className="mt-2.5 line-clamp-2 text-[14px] leading-relaxed text-[#3A2E26]">{row.text}</p>
      <p className="mt-2 text-[11.5px] text-[#A2937F]">
        {ago(row.at)} · {dateOf(row.at)}
      </p>
    </CardShell>
  );
}

function MonthlyCard({ row, name, onOpen }) {
  const answered = REFLECTION_QUESTIONS.filter((q) => String(row.answers[q.id] || "").trim()).length;
  const first = REFLECTION_QUESTIONS.map((q) => String(row.answers[q.id] || "").trim()).find(Boolean) || "";
  return (
    <CardShell onOpen={onOpen} label={`פתיחת הסיכום של ${name} ל${monthLabel(row.month)}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip icon={User} tone="clay">
          {name}
        </Chip>
        <Chip icon={CalendarDays} tone="green">
          {monthLabel(row.month)}
        </Chip>
      </div>
      <p className="mt-2.5 line-clamp-2 text-[14px] leading-relaxed text-[#3A2E26]">{first || "— ללא תוכן —"}</p>
      <p className="mt-2 text-[11.5px] text-[#A2937F]">
        {answered} מתוך {REFLECTION_QUESTIONS.length} שאלות · עודכן {dateOf(row.at)}
      </p>
    </CardShell>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-3xl border border-[#E8DCCB] bg-white p-4">
          <div className="flex gap-1.5">
            <span className="h-5 w-24 animate-pulse rounded-full bg-[#F0E8DC]" />
            <span className="h-5 w-20 animate-pulse rounded-full bg-[#F5EFE6]" />
          </div>
          <span className="mt-3 block h-3.5 w-full animate-pulse rounded bg-[#F5EFE6]" />
          <span className="mt-2 block h-3.5 w-3/5 animate-pulse rounded bg-[#F5EFE6]" />
          <span className="mt-3 block h-3 w-28 animate-pulse rounded bg-[#F7F2EA]" />
        </div>
      ))}
    </div>
  );
}

function Empty({ tab, filtered, onClear }) {
  return (
    <div className="rounded-3xl border border-[#CCBDAB] bg-white px-5 py-10 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F5EFE6]">
        <Inbox size={22} className="text-[#A2937F]" />
      </span>
      {filtered ? (
        <>
          <p className="mt-3 text-[14px] font-bold text-[#3A2E26]">אין דיווחים שמתאימים לסינון</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#7C6E60]">
            אפשר לבחור שגריר/ה אחר/ת, חודש אחר, או לנקות את הסינון.
          </p>
          <button
            onClick={onClear}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[#CCBDAB] bg-white px-5 text-[13px] font-bold text-[#844442] transition active:scale-95"
          >
            <RotateCcw size={14} /> ניקוי הסינון
          </button>
        </>
      ) : tab === "calls" ? (
        <>
          <p className="mt-3 text-[14px] font-bold text-[#3A2E26]">עדיין אין עדכוני שיחה</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#7C6E60]">
            עדכון נוצר כששגריר/ה לוחץ/ת על &quot;עדכון אחרי שיחה&quot; בכרטיס מועמד/ת,
            במסך &quot;המועמדים שלי&quot;.
          </p>
        </>
      ) : (
        <>
          <p className="mt-3 text-[14px] font-bold text-[#3A2E26]">עדיין אין סיכומים חודשיים</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#7C6E60]">
            סיכום נוצר כששגריר/ה ממלא/ת את &quot;איך עבר החודש?&quot; בלשונית
            &quot;אני כשגריר&quot;.
          </p>
        </>
      )}
    </div>
  );
}

/* ───────── הדיווח המלא ─────────
   חלון צף מעל הרשימה. אין כאן שום ניווט, ולכן מקום הגלילה והסינון
   נשמרים בדיוק; כפתור "חזור" של הטלפון סוגר את החלון ולא יוצא מהמסך. */
function ReportModal({ row, name, onClose }) {
  useBackToClose(true, onClose);
  const isCall = row.kind === "call";

  return (
    <div className="fixed inset-0 z-[150] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-2 border-b border-[#E8DCCB] bg-white px-5 py-4">
          <button
            onClick={onClose}
            aria-label="סגירה"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5EFE6] text-[#7C6E60] transition active:scale-90"
          >
            <X size={18} />
          </button>
          <div className="min-w-0 text-right">
            <p className="truncate text-[16px] font-bold text-[#3A2E26]">
              {isCall ? row.candidateName || "עדכון שיחה" : monthLabel(row.month)}
            </p>
            <p className="mt-0.5 truncate text-[12px] text-[#7C6E60]">
              {isCall ? `עדכון שיחה · ${name}` : `סיכום חודשי · ${name}`}
            </p>
          </div>
        </div>

        <div className="px-5 py-4">
          {isCall ? (
            <>
              <p className="whitespace-pre-line rounded-2xl bg-[#F5EFE6] px-4 py-3 text-[14px] leading-relaxed text-[#3A2E26]">
                {row.text}
              </p>
              <p className="mt-3 text-[12px] text-[#A2937F]">
                נרשם ב-{dateOf(row.at)} בשעה {timeOf(row.at)}
              </p>
              <Link
                href={`/crm?openCandidate=${row.candidateId}`}
                className="mt-4 flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-[#CCBDAB] bg-white text-[13px] font-bold text-[#844442] transition active:scale-95"
              >
                לכרטיס של {row.candidateName} <ChevronLeft size={15} />
              </Link>
            </>
          ) : (
            <>
              <div className="space-y-3">
                {REFLECTION_QUESTIONS.map((qq, i) => {
                  const v = String(row.answers[qq.id] || "").trim();
                  return (
                    <div key={qq.id}>
                      <p className="mb-1 flex items-center gap-1.5 text-[12px] font-bold text-[#A8763A]">
                        <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#E8DCCB] text-[10px] text-[#5E4A3C]">
                          {i + 1}
                        </span>
                        {qq.label}
                      </p>
                      <p className="whitespace-pre-line rounded-2xl bg-[#F5EFE6] px-4 py-3 text-[13.5px] leading-relaxed text-[#3A2E26]">
                        {v || "— לא נענה —"}
                      </p>
                    </div>
                  );
                })}
              </div>
              {row.at && (
                <p className="mt-3 text-[12px] text-[#A2937F]">עודכן לאחרונה ב-{dateOf(row.at)}</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
