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

const COLLECTION = "ambassador_applications";

/** חיתוך בטוח: מחרוזת נקייה באורך סביר, כדי שלא ייכתב זבל למסד. */
const clean = (v, max) => String(v ?? "").trim().slice(0, max);

/* ───────────────────────── שאלות ההיכרות ─────────────────────────
   מפתח קבוע לכל שאלה. הניסוח יכול להשתנות בעתיד בלי לשבור רשומות
   שכבר נשמרו, כי מה שנשמר במסד הוא המפתח ולא הכותרת. */
export const AMBASSADOR_QUESTIONS = [
  {
    key: "gift",
    label: "תכונה מיוחדת ומתנה למרחב",
    prompt:
      "איזו תכונה מיוחדת את/ה מעריך/ה בעצמך, ואיך היא יכולה להביא ברכה או ערך למרחב של משדכים ואנשים שדואגים לחיבורים?",
    placeholder: "מה את/ה מביא/ה איתך",
  },
  {
    key: "sentence",
    label: "המשפט שתמיד אומרים עליך",
    prompt: "מה המשפט שאנשים סביבך נוהגים להגיד עליך כשמתארים אותך?",
    placeholder: "המשפט שחוזר שוב ושוב",
  },
  {
    key: "background",
    label: "רקע, חוויה והתנסות",
    prompt:
      "מאיזה מקום או חוויית חיים את/ה מגיע/ה, והאם יש לך כבר התנסות כלשהי — רשמית או לא רשמית — בחיבור בין אנשים, הקשבה או ליווי?",
    placeholder: "מאיפה את/ה מגיע/ה, ומה כבר עשית",
  },
  {
    key: "circle",
    label: "מעגל ההיכרות",
    prompt: "כמה בערך אנשים את/ה מכיר/ה במעגלים שלך — חברים, קהילה, עבודה, משפחה מורחבת?",
    placeholder: "מספר בערך, ואיפה המעגלים שלך",
  },
  {
    key: "why",
    label: "למה להיכנס ולהתכשר",
    prompt:
      "מה להערכתך יעזור לך להיכנס לתהליך, ולמה חשוב לך לקבל הכשרה בתחום ולהיות חלק מהמרחב הזה מבפנים?",
    placeholder: "מה יעזור לך, ולמה זה חשוב לך",
  },
];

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

/* ───────────────────────── כתיבה מהטופס הציבורי ───────────────────────── */

/**
 * שמירת פנייה חדשה. נקראת מהעמוד הציבורי, בלי התחברות.
 * status חייב להיות "pending": זה תנאי בכללי האבטחה בשרת.
 */
export async function saveAmbassadorApplication(form = {}) {
  const payload = {
    status: "pending",
    source: "ambassador-form",
    name: clean(form.name, 120),
    phone: clean(form.phone, 40),
    email: clean(form.email, 160),
    createdAt: new Date().toISOString(),
  };
  AMBASSADOR_QUESTIONS.forEach((q) => {
    payload[q.key] = clean(form[q.key], 1500);
  });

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

/** עדכון סטטוס של פנייה. נשמר במסד יחד עם מי עדכן/ה ומתי. */
export async function setApplicationStatus(id, status, byEmail = "") {
  const known = APPLICATION_STATUSES.some((s) => s.id === status);
  if (!id || !known) throw new Error("סטטוס לא מוכר");
  await updateDoc(doc(crmDb, COLLECTION, id), {
    status,
    statusBy: clean(byEmail, 160),
    statusAt: new Date().toISOString(),
  });
}

/** הערה פנימית של הצוות על הפנייה. אינה נראית למי שנרשם/ה. */
export async function setApplicationNote(id, note) {
  if (!id) return;
  await updateDoc(doc(crmDb, COLLECTION, id), { note: clean(note, 1500) });
}
