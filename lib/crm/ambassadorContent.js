// ============================================================================
//  התוכן של עמוד השגרירים.
//
//  כל מילה שמופיעה בעמוד יושבת כאן כברירת מחדל, ואפשר להחליף אותה
//  מלוח הבקרה בלי לגעת בקוד. מה שנשמר בלוח הבקרה גובר, וכל שדה שלא
//  נשמר נופל חזרה לברירת המחדל - ולכן אי אפשר לרוקן את העמוד בטעות.
//
//  האוסף הוא ambassador_settings, אוסף חדש ועצמאי. הקריאה אליו פתוחה
//  (העמוד ציבורי ואין בו התחברות), והכתיבה למנהלת בלבד.
//
//  מפתחות השאלות (key) הם מה שנשמר ברשומה של כל נרשם/ת. הם לעולם
//  אינם משתנים גם כשמנסחים מחדש את הכותרת, ולכן שינוי ניסוח אינו
//  פוגע בשום פנייה שכבר התקבלה.
// ============================================================================

import { doc, getDoc, setDoc } from "firebase/firestore";
import { crmDb } from "./firebaseClient";

const COLLECTION = "ambassador_settings";
const DOC = "current";

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

/* ───────────────────────── ברירת המחדל ───────────────────────── */

export const DEFAULT_CONTENT = {
  // הפתיח
  eyebrow: "מאגר השידוכים לחוות ולגבעות",
  title: "להיות שגריר/ה",
  titleAccent: "באדמה",
  sub: "לא צריך להיות מומחה. צריך להיות מישהו שאנשים מספרים לו דברים.",
  cta: "אני רוצה להצטרף",

  // "מה זה בעצם" - שאלה ותשובה
  qaEyebrow: "בלי הקדמות",
  qaTitle: "מה זה בעצם",
  qaTitleAccent: "להיות שגריר/ה",
  qa: [
    {
      q: "מה זה אומר להיות שגריר/ה?",
      a: "אני משייכת לך עד ארבעה משויכים ומשויכות מתוך המאגר — ואת/ה תהיה/י עבורם כתובת חמה, קרובה ודיסקרטית.",
    },
    {
      q: "איך מתבצע בירור והתאמה?",
      a: "שגרירים אחרים יכולים לברר איתך לפני שמציעים להם, כדי לבדוק ולדייק התאמות בצורה נעימה ומכובדת.",
    },
    {
      q: "איך נראה הקשר השוטף?",
      a: "שיחה אחת בחודש עם כל משויך/ת — לשמוע מה שלומו/ה ולדווח קצת רשמים. מעטפת חמה גם כשאין הצעה על הפרק.",
    },
    {
      q: "מה יוצא מזה להם, ומה יוצא לך?",
      a: "מתוך הדיווחים שלך אנחנו מארגנים להם ימי ריטריט, מפגשי היכרות, מאמנים וליווי שמתאים להם — ולך אנחנו מארגנים הכשרות שמתאימות לך.",
    },
  ],

  // מילה למי שחושש/ת
  calmTitle: "ואם אני עדיין לא יודע/ת איך עושים את זה?",
  calmBody:
    "אז את/ה בדיוק במקום הנכון. אף אחד לא נולד שדכן, ואף אחד כאן לא מצפה ממך להגיע עם ניסיון. יש הכשרה, יש ליווי, ויש מרחב שלם של אנשים שעושים את זה יחד.",
  calmNote: "מה שצריך להביא זה לב פתוח, שיקול דעת, והרצון להיות מהאנשים שעושים טוב בשקט.",

  // הטופס
  formEyebrow: "הרשמה",
  formTitle: "נשמח להכיר אותך",
  formSub: "כמה פרטים וכמה שאלות. אין תשובות נכונות — אנחנו באמת רוצים לדעת מי את/ה.",
  labelName: "שם מלא",
  labelPhone: "מספר טלפון",
  labelEmail: "כתובת מייל",
  questionsDivider: "שאלות היכרות",
  submit: "שליחת הפנייה",
  privacy: "הפרטים נשמרים אצלנו בלבד, ומשמשים רק כדי ליצור איתך קשר.",

  // מסך התודה
  doneTitle: "קיבלנו. תודה שבאת.",
  doneBody:
    "הפנייה שלך הגיעה אלינו, ואנחנו קוראים כל מילה. ניצור איתך קשר בימים הקרובים, נכיר, ונספר על ההכשרה ועל איך זה עובד מבפנים.",
  doneNote: "בינתיים — אם עולה לך שם של מישהו שכדאי שנכיר, שמרי אותו. זה בדיוק מה שנעשה יחד.",

  // שאלות ההיכרות. required קובע אם חובה לענות לפני שליחה.
  questions: [
    {
      key: "gift",
      label: "תכונה מיוחדת ומתנה למרחב",
      prompt:
        "איזו תכונה מיוחדת את/ה מעריך/ה בעצמך, ואיך היא יכולה להביא ברכה או ערך למרחב של משדכים ואנשים שדואגים לחיבורים?",
      placeholder: "מה את/ה מביא/ה איתך",
      required: false,
    },
    {
      key: "sentence",
      label: "המשפט שתמיד אומרים עליך",
      prompt: "מה המשפט שאנשים סביבך נוהגים להגיד עליך כשמתארים אותך?",
      placeholder: "המשפט שחוזר שוב ושוב",
      required: false,
    },
    {
      key: "background",
      label: "רקע, חוויה והתנסות",
      prompt:
        "מאיזה מקום או חוויית חיים את/ה מגיע/ה, והאם יש לך כבר התנסות כלשהי — רשמית או לא רשמית — בחיבור בין אנשים, הקשבה או ליווי?",
      placeholder: "מאיפה את/ה מגיע/ה, ומה כבר עשית",
      required: false,
    },
    {
      key: "circle",
      label: "מעגל ההיכרות",
      prompt: "כמה בערך אנשים את/ה מכיר/ה במעגלים שלך — חברים, קהילה, עבודה, משפחה מורחבת?",
      placeholder: "מספר בערך, ואיפה המעגלים שלך",
      required: true,
    },
    {
      key: "why",
      label: "למה דווקא עכשיו",
      prompt: "מה גורם לך לרצות להיכנס לזה עכשיו, ומה היית רוצה לקבל מההכשרה ומהמרחב הזה?",
      placeholder: "מה מביא אותך לכאן",
      required: false,
    },
  ],
};

/* ───────────────────────── מיזוג ───────────────────────── */

const textKeys = Object.keys(DEFAULT_CONTENT).filter(
  (k) => k !== "qa" && k !== "questions"
);

/** שאלה תקינה: יש לה מפתח וכותרת. השאר יכול להיות ריק. */
const normalizeQuestion = (q, i) => {
  const key = clean(q?.key, 60) || `q${i + 1}`;
  const label = clean(q?.label, 160);
  if (!label) return null;
  return {
    key,
    label,
    prompt: clean(q?.prompt, 600),
    placeholder: clean(q?.placeholder, 160),
    required: q?.required === true,
  };
};

const normalizeQa = (item) => {
  const q = clean(item?.q, 240);
  const a = clean(item?.a, 900);
  if (!q && !a) return null;
  return { q, a };
};

/**
 * מיזוג ההגדרות השמורות עם ברירת המחדל.
 * כל שדה ריק נופל חזרה לערך המובנה, ולכן אי אפשר לרוקן את העמוד בטעות.
 * רשימה ששמורה במפורש כריקה נשארת ריקה - זו בחירה ולא חוסר מידע.
 */
export function resolveContent(saved) {
  const s = saved && typeof saved === "object" ? saved : {};
  const out = { ...DEFAULT_CONTENT };

  textKeys.forEach((k) => {
    const v = clean(s[k], 2000);
    if (v) out[k] = v;
  });

  if (Array.isArray(s.qa)) {
    out.qa = s.qa.map(normalizeQa).filter(Boolean);
  }
  if (Array.isArray(s.questions)) {
    const list = s.questions.map(normalizeQuestion).filter(Boolean);
    // מפתח כפול היה דורס תשובה אחרת באותה רשומה
    const seen = new Set();
    out.questions = list.filter((q) => {
      if (seen.has(q.key)) return false;
      seen.add(q.key);
      return true;
    });
  }

  return out;
}

/* ───────────────────────── קריאה וכתיבה ───────────────────────── */

/**
 * טעינת התוכן. מחזיר גם דגל blocked, כדי שאפשר יהיה להבדיל בין
 * "אין הגדרות שמורות" לבין "הקריאה נחסמה" ולהציג כישלון גלוי.
 */
export async function loadAmbassadorContent() {
  try {
    const snap = await getDoc(doc(crmDb, COLLECTION, DOC));
    return { content: resolveContent(snap.exists() ? snap.data() : null), blocked: false };
  } catch {
    return { content: resolveContent(null), blocked: true };
  }
}

/** שמירת התוכן מלוח הבקרה. מנהלת בלבד, לפי כללי האבטחה. */
export async function saveAmbassadorContent(content = {}) {
  const payload = {};
  textKeys.forEach((k) => {
    payload[k] = clean(content[k], 2000);
  });
  payload.qa = (Array.isArray(content.qa) ? content.qa : []).map(normalizeQa).filter(Boolean);
  payload.questions = (Array.isArray(content.questions) ? content.questions : [])
    .map(normalizeQuestion)
    .filter(Boolean);
  payload.updatedAt = new Date().toISOString();

  await setDoc(doc(crmDb, COLLECTION, DOC), payload, { merge: true });
  return resolveContent(payload);
}

/** מפתח חדש לשאלה שנוספת בלוח הבקרה. יציב, ולא מתנגש בקיימים. */
export function newQuestionKey(existing = []) {
  const taken = new Set(existing.map((q) => q.key));
  let n = existing.length + 1;
  let key = `q${n}`;
  while (taken.has(key)) {
    n += 1;
    key = `q${n}`;
  }
  return key;
}
