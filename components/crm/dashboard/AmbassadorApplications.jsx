"use client";

// תיבת הפניות מטופס השגרירים.
//
// כל מי שמילא/ה את העמוד הציבורי מופיע/ה כאן. אפשר לפתוח את התשובות,
// לדבר איתו/ה ישירות בוואטסאפ, לעדכן סטטוס ולרשום הערה פנימית.
//
// אישור כאן הוא סימון במעקב בלבד. הוא אינו יוצר משתמש, אינו נותן
// הרשאות ואינו נוגע ברשימת ההרשאות - הכניסה למערכת ממשיכה להיות
// מנוהלת אך ורק שם.

import { useEffect, useMemo, useState } from "react";
import {
  Users, MessageCircle, Phone, Mail, ChevronDown, AlertTriangle, Check, Loader2,
  Archive, Undo2, Inbox,
} from "lucide-react";
import { useCrmStore } from "@/lib/crm/store";
import { waDigits } from "@/components/crm/profiles/ProfileCard";
import { prettyPhone } from "@/components/crm/ui/CopyStaffButton";
import {
  APPLICATION_STATUSES, statusLabel, isArchivedApplication,
  subscribeAmbassadorApplications, setApplicationStatus, setApplicationNote,
  setApplicationArchived,
} from "@/lib/crm/ambassadorApplications";
import { DEFAULT_CONTENT, loadAmbassadorContent } from "@/lib/crm/ambassadorContent";

// שדות שאינם תשובה לשאלה. כל שדה טקסט אחר ברשומה נחשב תשובה, ולכן
// תשובה לשאלה שנמחקה מהעמוד ממשיכה להופיע כאן ואינה נעלמת לעולם.
const RESERVED = new Set([
  "id", "status", "source", "name", "phone", "email", "createdAt",
  "note", "statusBy", "statusAt", "askedLabels",
  "archived", "archivedAt", "archivedBy",
]);

/**
 * סדר התשובות להצגה: קודם השאלות כפי שהן בעמוד היום, אחר כך כותרות
 * שהנרשם/ת ראה/תה בפועל, ולבסוף כל תשובה נוספת שנשמרה ברשומה.
 */
function answersOf(row, current) {
  const labels = new Map();
  const order = [];
  const push = (key, label) => {
    if (!key) return;
    if (!labels.has(key)) order.push(key);
    labels.set(key, label || labels.get(key) || key);
  };
  (current || []).forEach((q) => push(q.key, q.label));
  (Array.isArray(row.askedLabels) ? row.askedLabels : []).forEach((x) => push(x?.key, x?.label));
  Object.keys(row).forEach((k) => {
    if (!RESERVED.has(k) && typeof row[k] === "string") push(k, labels.get(k));
  });
  return order.map((key) => ({ key, label: labels.get(key) || key, value: String(row[key] || "").trim() }));
}

const TONE = {
  gold: "bg-[#FDF6E7] text-[#7A5A18] border-[#E7CE92]",
  clay: "bg-[#F6EAE8] text-[#844442] border-[#DFBDB8]",
  green: "bg-[#E4EDE6] text-[#3F5A48] border-[#B9CCBF]",
  muted: "bg-[#F0ECE5] text-[#7C6E60] border-[#D9CBB8]",
};

const toneOf = (id) => TONE[APPLICATION_STATUSES.find((s) => s.id === id)?.tone] || TONE.gold;

export default function AmbassadorApplications() {
  const role = useCrmStore((s) => s.role);
  const googleUser = useCrmStore((s) => s.googleUser);
  const showToast = useCrmStore((s) => s.showToast);

  const [rows, setRows] = useState([]);
  const [blocked, setBlocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  // פעילות או ארכיון. ברירת המחדל היא הרשימה הפעילה, כי זה המסך
  // שמחכה לטיפול.
  const [view, setView] = useState("active");
  const [err, setErr] = useState("");
  // רשימת השאלות כפי שהיא בעמוד היום, כדי שהכותרות כאן יהיו מעודכנות
  const [questions, setQuestions] = useState(DEFAULT_CONTENT.questions);

  const isStaff = role === "staff" || role === "admin";
  const isAdmin = role === "admin";

  useEffect(() => {
    if (!isStaff) return undefined;
    let alive = true;
    loadAmbassadorContent().then(({ content }) => {
      if (alive) setQuestions(content.questions || DEFAULT_CONTENT.questions);
    });
    return () => {
      alive = false;
    };
  }, [isStaff]);

  useEffect(() => {
    if (!isStaff) return undefined;
    const stop = subscribeAmbassadorApplications((data) => {
      if (data === null) {
        setBlocked(true);
        setLoaded(true);
        return;
      }
      setBlocked(false);
      setRows(data);
      setLoaded(true);
    });
    return stop;
  }, [isStaff]);

  const active = useMemo(() => rows.filter((r) => !isArchivedApplication(r)), [rows]);
  const archived = useMemo(() => rows.filter((r) => isArchivedApplication(r)), [rows]);
  const newCount = useMemo(
    () => active.filter((r) => (r.status || "pending") === "pending").length,
    [active]
  );
  const shown = view === "archive" ? archived : active;

  if (!isStaff) return null;

  const changeStatus = async (row, status) => {
    if (!isAdmin) return;
    setBusyId(row.id);
    setErr("");
    try {
      const movedToArchive = await setApplicationStatus(row.id, status, googleUser?.email || "");
      showToast(
        movedToArchive
          ? `${row.name} · ${statusLabel(status)} · עבר/ה לארכיון`
          : `${row.name} · ${statusLabel(status)}`
      );
    } catch (e) {
      setErr(`העדכון נכשל: ${e?.code || ""} ${e?.message || String(e)}`);
    } finally {
      setBusyId(null);
    }
  };

  const toggleArchive = async (row, next) => {
    if (!isAdmin) return;
    setBusyId(row.id);
    setErr("");
    try {
      await setApplicationArchived(row.id, next, googleUser?.email || "");
      showToast(next ? `${row.name} הועבר/ה לארכיון` : `${row.name} חזר/ה לרשימה הפעילה`);
      if (next && openId === row.id) setOpenId(null);
    } catch (e) {
      setErr(`הפעולה נכשלה: ${e?.code || ""} ${e?.message || String(e)}`);
    } finally {
      setBusyId(null);
    }
  };

  const fmt = (iso) => {
    try {
      return new Date(iso).toLocaleDateString("he-IL");
    } catch {
      return "";
    }
  };

  return (
    <>
      <h2 className="mt-8 mb-3 flex items-center gap-1.5 text-[15px] font-bold text-[#3A2E26]">
        <Users size={17} /> פניות להיות שגריר/ה
        {newCount > 0 && (
          <span className="rounded-full bg-[#844442] px-2 py-0.5 text-[11px] font-bold text-white">
            {newCount}
          </span>
        )}
      </h2>

      {/* כישלון גלוי: אם כללי האבטחה של האוסף טרם פורסמו, הקריאה נחסמת,
          וזה חייב להיראות על המסך ולא להיעלם בשקט. */}
      {blocked && (
        <div className="mb-3 flex items-start gap-2 rounded-2xl border-2 border-[#C24545] bg-red-50 px-3.5 py-3">
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-[#C24545]" />
          <div className="text-[12px] leading-relaxed text-[#C24545]">
            <p className="font-bold">תיבת פניות השגרירים חסומה</p>
            <p className="mt-0.5">
              כללי האבטחה של
              <span className="font-bold"> ambassador_applications </span>
              עדיין לא פורסמו ב-Firebase. עד שזה ייעשה, פניות מהטופס לא יישמרו ולא יוצגו כאן.
              יש להדביק את הכללים בקונסולה וללחוץ "פרסם".
            </p>
          </div>
        </div>
      )}

      {err && (
        <p className="mb-3 rounded-2xl bg-red-50 px-3 py-2 text-[12px] font-semibold text-[#C24545]">{err}</p>
      )}

      {/* פעילות מול ארכיון. המסך הראשי נשאר רק עם מה שמחכה לטיפול,
          ומה שטופל ממשיך להיות זמין לצפייה - בלי שנמחק דבר. */}
      <div className="mb-2.5 flex rounded-2xl border border-[#CCBDAB] bg-white p-1" role="tablist">
        {[
          ["active", "ממתינות לטיפול", Inbox, active.length],
          ["archive", "ארכיון", Archive, archived.length],
        ].map(([id, label, Icon, n]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            onClick={() => {
              setView(id);
              setOpenId(null);
            }}
            className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[12.5px] font-bold transition ${
              view === id ? "bg-[#844442] text-white shadow-sm" : "text-[#844442]"
            }`}
          >
            <Icon size={14} strokeWidth={1.9} />
            <span className="truncate">{label}</span>
            <span
              className={`rounded-full px-1.5 text-[11px] ${
                view === id ? "bg-white/20 text-white" : "bg-[#F5EFE6] text-[#7C6E60]"
              }`}
            >
              {n}
            </span>
          </button>
        ))}
      </div>

      {!blocked && loaded && shown.length === 0 ? (
        <p className="rounded-3xl border border-[#CCBDAB] bg-white px-4 py-6 text-center text-[13px] leading-relaxed text-[#7C6E60]">
          {view === "archive"
            ? "הארכיון ריק. פנייה שתסומן כאושר/ה או לא כעת, או שתועבר לכאן ידנית, תופיע כאן."
            : rows.length === 0
            ? "עדיין אין פניות. מי שימלא את הטופס יופיע כאן."
            : "אין פניות שממתינות לטיפול. הכול מסודר."}
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((row) => {
            const status = row.status || "pending";
            const open = openId === row.id;
            return (
              <div
                key={row.id}
                className={`overflow-hidden rounded-3xl border bg-white shadow-[0_4px_18px_rgba(58,51,53,0.06)] ${
                  status === "pending" && view !== "archive"
                    ? "border-2 border-[#D9A441]"
                    : "border-[#CCBDAB]"
                }`}
              >
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-bold ${toneOf(status)}`}
                    >
                      {statusLabel(status)}
                    </span>
                    <div className="min-w-0 text-right">
                      <p className="truncate text-[15px] font-bold text-[#3A2E26]">{row.name}</p>
                      {row.createdAt && (
                        <p className="mt-0.5 text-[11.5px] text-[#A2937F]">התקבל ב-{fmt(row.createdAt)}</p>
                      )}
                      {view === "archive" && row.archivedAt && (
                        <p className="mt-0.5 text-[11.5px] text-[#A2937F]">
                          הועבר לארכיון ב-{fmt(row.archivedAt)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* פנייה ישירה, בלי לצאת מהמסך */}
                  {row.phone && (
                    <div className="mt-3 border-t border-[#E8DCCB] pt-3">
                      <p dir="ltr" className="mb-2 text-right text-[13px] font-bold text-[#3A2E26]">
                        {prettyPhone(row.phone)}
                      </p>
                      <div className="flex gap-2">
                        <a
                          href={`https://wa.me/${waDigits(row.phone)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex flex-[1.4] items-center justify-center gap-1.5 rounded-2xl bg-[#62826B] px-3 py-2.5 text-[13px] font-semibold text-white transition active:scale-95"
                        >
                          <MessageCircle size={15} /> וואטסאפ
                        </a>
                        <a
                          href={`tel:${row.phone}`}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#844442] px-3 py-2.5 text-[13px] font-semibold text-white transition active:scale-95"
                        >
                          <Phone size={15} /> חיוג
                        </a>
                      </div>
                    </div>
                  )}

                  {row.email && (
                    <a
                      href={`mailto:${row.email}`}
                      dir="ltr"
                      className="mt-2 flex items-center justify-end gap-1.5 text-[12px] font-semibold text-[#844442]"
                    >
                      {row.email} <Mail size={13} />
                    </a>
                  )}

                  <button
                    onClick={() => setOpenId(open ? null : row.id)}
                    aria-expanded={open}
                    className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl bg-[#F5EFE6] px-3.5 py-2.5 text-[12.5px] font-bold text-[#3A2E26] transition active:scale-[0.99]"
                  >
                    {open ? "סגירת התשובות" : "קריאת התשובות"}
                    <ChevronDown
                      size={16}
                      className={`text-[#A2937F] transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>

                  {open && (
                    <div className="mt-3 space-y-3">
                      {answersOf(row, questions).map((a, i) => (
                        <div key={a.key}>
                          <p className="mb-1 flex items-center gap-1.5 text-[11.5px] font-bold text-[#A8763A]">
                            <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#E8DCCB] text-[10px] text-[#5E4A3C]">
                              {i + 1}
                            </span>
                            {a.label}
                          </p>
                          <p className="whitespace-pre-line rounded-2xl bg-[#F5EFE6] px-3 py-2.5 text-[12.5px] leading-relaxed text-[#3A2E26]">
                            {a.value || "— לא נענה —"}
                          </p>
                        </div>
                      ))}

                      {isAdmin && <NoteBox row={row} onError={setErr} />}
                    </div>
                  )}
                </div>

                {/* עדכון סטטוס. פעולה של מנהלת בלבד, בדיוק כמו בכללי האבטחה. */}
                {isAdmin ? (
                  <div className="flex flex-wrap gap-1.5 border-t border-[#E8DCCB] bg-[#FBF7F1] px-4 py-3">
                    {APPLICATION_STATUSES.map((s) => {
                      const on = s.id === status;
                      return (
                        <button
                          key={s.id}
                          onClick={() => changeStatus(row, s.id)}
                          disabled={busyId === row.id || on}
                          className={`flex min-h-[34px] items-center gap-1 rounded-full border px-3 text-[12px] font-bold transition active:scale-95 disabled:opacity-100 ${
                            on ? toneOf(s.id) : "border-[#D9CBB8] bg-white text-[#7C6E60]"
                          }`}
                        >
                          {busyId === row.id && !on ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : on ? (
                            <Check size={12} strokeWidth={2.6} />
                          ) : null}
                          {s.label}
                        </button>
                      );
                    })}

                    {/* השליטה הידנית: אפשר לסיים טיפול גם בלי להכריע
                        בסטטוס, ואפשר להחזיר משם בכל רגע. */}
                    <button
                      onClick={() => toggleArchive(row, view !== "archive")}
                      disabled={busyId === row.id}
                      className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-2xl border border-[#D9CBB8] bg-white text-[12.5px] font-bold text-[#7C6E60] transition active:scale-[0.99] disabled:opacity-50"
                    >
                      {busyId === row.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : view === "archive" ? (
                        <Undo2 size={13} />
                      ) : (
                        <Archive size={13} />
                      )}
                      {view === "archive" ? "החזרה לרשימה הפעילה" : "סיום טיפול · העברה לארכיון"}
                    </button>
                  </div>
                ) : (
                  <p className="border-t border-[#E8DCCB] bg-[#FBF7F1] px-4 py-2.5 text-[11.5px] text-[#A2937F]">
                    עדכון סטטוס זמין למנהלת בלבד
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ───────── הערה פנימית ─────────
   לא נראית למי שנרשם/ה. נשמרת רק בלחיצה, כדי שלא ייכתב למסד בכל הקלדה. */
function NoteBox({ row, onError }) {
  const [value, setValue] = useState(row.note || "");
  const [state, setState] = useState("idle");

  useEffect(() => {
    setValue(row.note || "");
  }, [row.note]);

  const dirty = value.trim() !== String(row.note || "").trim();

  const save = async () => {
    if (!dirty || state === "saving") return;
    setState("saving");
    try {
      await setApplicationNote(row.id, value);
      setState("saved");
      setTimeout(() => setState("idle"), 1500);
    } catch (e) {
      setState("idle");
      onError(`שמירת ההערה נכשלה: ${e?.code || ""} ${e?.message || String(e)}`);
    }
  };

  return (
    <div className="border-t border-[#E8DCCB] pt-3">
      <p className="mb-1.5 text-[11.5px] font-bold text-[#5E5048]">הערה פנימית</p>
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="מה סיכמתם בשיחה, מה חסר, למה כדאי לחזור"
        className="min-h-[70px] w-full rounded-2xl border border-[#D9CBB8] bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-[#3A2E26] outline-none transition placeholder:text-[#BCAC97] focus:border-[#844442]"
      />
      <button
        onClick={save}
        disabled={!dirty || state === "saving"}
        className="mt-2 w-full rounded-2xl border border-[#D9CBB8] bg-white py-2.5 text-[12.5px] font-bold text-[#844442] transition active:scale-[0.99] disabled:opacity-45"
      >
        {state === "saving" ? "שומרת…" : state === "saved" ? "נשמר ✓" : "שמירת ההערה"}
      </button>
    </div>
  );
}
