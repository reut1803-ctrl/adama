// ============================================================================
//  פניות להיות שגריר/ה באדמה.
//
//  יחידה סגורה, בדיוק כמו שכבת האירוע: אוסף חדש ועצמאי משלה
//  (ambassador_applications), והיא מייבאת את החיבור למסד הנתונים ישירות
//  ולא דרך החנות המרכזית. לכן אי אפשר לשבור ממנה שום מסך קיים, ושום
//  זרימה קיימת אינה משתנה.
//
//  הטופס הציבורי יוצר רשומה במצב "pending" בלבד. ההחלטה מי הופך/ת
//  לשגריר/ה נשארת אצל המנהלת, ואישור כאן אינו פותח לאיש גישה למערכת:
//  הרשאות הכניסה ממשיכות להינתן אך ורק ברשימת ההרשאות שבלוח הבקרה.
// ============================================================================

import {
  addDoc, collection, doc, onSnapshot, orderBy, query, updateDoc,
} from "firebase/firestore";
import { crmDb } from "./firebaseClient";
import { DEFAULT_CONTENT } from "./ambassadorContent";

const COLLECTION = "ambassador_applications";

/** חיתוך בטוח: מחרוזת נקייה באורך סביר, כדי שלא ייכתב זבל למסד. */
const clean = (v, max) => String(v ?? "").trim().slice(0, max);

/* ───────── שאלות ההיכרות ─────────
   הניסוחים חיים בשכבת התוכן, כי המנהלת עורכת אותם מלוח הבקרה.
   היצוא הזה נשאר כברירת מחדל למי שקורא בלי לטעון הגדרות. */
export const AMBASSADOR_QUESTIONS = DEFAULT_CONTENT.questions;

/* ───────────────────────── סטטוסים ─────────────────────────
   id נשמר במסד. label הוא מה שרואים על המסך. */
export const APPLICATION_STATUSES = [
  { id: "pending", label: "חדש", tone: "gold" },
  { id: "contacted", label: "בשיחה", tone: "clay" },
  { id: "approved", label: "אושר/ה", tone: "green" },
  { id: "declined", label: "לא כעת", tone: "muted" },
];

export const statusLabel = (id) =>
  APPLICATION_STATUSES.find((s) => s.id === id)?.label || "חדש";

// סטטוסים שמשמעותם "טופל". פנייה כזו אינה ממתינה יותר לכלום.
const SETTLED = new Set(["approved", "declined"]);

/**
 * האם הפנייה בארכיון.
 *
 * השדה archived הוא הקובע, והוא נכתב בכל פעם שמעדכנים סטטוס או לוחצים
 * על סיום טיפול. לרשומות ותיקות שנשמרו לפני שהארכיון היה קיים אין שדה
 * כזה, ולכן נגזרים מהסטטוס: מה שכבר אושר או נדחה נחשב מטופל. כך פניות
 * שכבר טופלו יורדות מהמסך הראשי מיד, בלי לגעת בהן אחת-אחת.
 */
export function isArchivedApplication(row) {
  if (typeof row?.archived === "boolean") return row.archived;
  return SETTLED.has(row?.status || "pending");
}

/* ───────────────────────── כתיבה מהטופס הציבורי ───────────────────────── */

/**
 * שמירת פנייה חדשה. נקראת מהעמוד הציבורי, בלי התחברות.
 * status חייב להיות "pending": זה תנאי בכללי האבטחה בשרת.
 */
export async function saveAmbassadorApplication(form = {}, questions = AMBASSADOR_QUESTIONS) {
  const payload = {
    status: "pending",
    source: "ambassador-form",
    name: clean(form.name, 120),
    phone: clean(form.phone, 40),
    email: clean(form.email, 160),
    createdAt: new Date().toISOString(),
  };
  // נשמרות השאלות שהיו על המסך בפועל, וגם הכותרות שלהן: כך פנייה
  // ישנה נשארת קריאה גם אחרי שהניסוחים בעמוד שונו.
  const list = Array.isArray(questions) && questions.length ? questions : AMBASSADOR_QUESTIONS;
  list.forEach((q) => {
    payload[q.key] = clean(form[q.key], 1500);
  });
  payload.askedLabels = list.map((q) => ({ key: q.key, label: clean(q.label, 160) }));

  const ref = await addDoc(collection(crmDb, COLLECTION), payload);
  return ref.id;
}

/* ───────────────────────── קריאה ועדכון בלוח הבקרה ───────────────────────── */

/**
 * מנוי חי לכל הפניות, החדשות ראשונות.
 * onData(rows) בהצלחה, onData(null) כשהקריאה נחסמה או נכשלה — כדי
 * שאפשר יהיה להציג כישלון גלוי במקום רשימה ריקה שנראית תקינה.
 */
export function subscribeAmbassadorApplications(onData) {
  try {
    return onSnapshot(
      query(collection(crmDb, COLLECTION), orderBy("createdAt", "desc")),
      (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => onData(null)
    );
  } catch {
    onData(null);
    return () => {};
  }
}

/**
 * עדכון סטטוס של פנייה. נשמר במסד יחד עם מי עדכן/ה ומתי.
 *
 * הסטטוס גורר גם את הארכיון: אושר/ה או לא כעת פירושם שהטיפול הסתיים,
 * ולכן הפנייה יורדת מהרשימה הפעילה. חזרה ל"חדש" או "בשיחה" מחזירה
 * אותה אליה. שום דבר אינו נמחק - רק עובר מקום.
 */
export async function setApplicationStatus(id, status, byEmail = "") {
  const known = APPLICATION_STATUSES.some((s) => s.id === status);
  if (!id || !known) throw new Error("סטטוס לא מוכר");
  const now = new Date().toISOString();
  const archived = SETTLED.has(status);
  await updateDoc(doc(crmDb, COLLECTION, id), {
    status,
    statusBy: clean(byEmail, 160),
    statusAt: now,
    archived,
    archivedAt: archived ? now : "",
    archivedBy: archived ? clean(byEmail, 160) : "",
  });
  return archived;
}

/**
 * העברה לארכיון או החזרה ממנו, בלי לגעת בסטטוס.
 * זו השליטה הידנית: אפשר לסיים טיפול בפנייה גם בלי להכריע בה.
 */
export async function setApplicationArchived(id, archived, byEmail = "") {
  if (!id) return;
  const now = new Date().toISOString();
  await updateDoc(doc(crmDb, COLLECTION, id), {
    archived: archived === true,
    archivedAt: archived ? now : "",
    archivedBy: archived ? clean(byEmail, 160) : "",
  });
}

/** הערה פנימית של הצוות על הפנייה. אינה נראית למי שנרשם/ה. */
export async function setApplicationNote(id, note) {
  if (!id) return;
  await updateDoc(doc(crmDb, COLLECTION, id), { note: clean(note, 1500) });
}
