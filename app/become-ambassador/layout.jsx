import { SITE_URL_PAGES, SITE_URL_VERCEL } from "../../lib/appConfig";

// תצוגה מקדימה של הקישור בוואטסאפ ובפייסבוק.
//
// העמוד עצמו הוא רכיב לקוח ולכן אינו יכול לייצא metadata. השכבה הזו היא
// רכיב שרת שיושב סביבו רק כדי לתת לו כותרת, תיאור ותמונת שיתוף משלו.
// היא אינה עוטפת שום לוגיקה ואינה נוגעת בעמוד.

const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
const siteUrl = base ? SITE_URL_PAGES : SITE_URL_VERCEL;

const TITLE = "להיות שגריר/ה באדמה";
const DESCRIPTION =
  "לא צריך להיות מומחה גדול. צריך להיות מישהו שאנשים מספרים לו דברים. הצטרפות למרחב השגרירים של מאגר אדמה.";
const SHARE_IMAGE = `${siteUrl}/assets/event/shepherd.jpg`;

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "he_IL",
    title: TITLE,
    description: DESCRIPTION,
    url: `${siteUrl}/become-ambassador`,
    images: [{ url: SHARE_IMAGE, width: 1200, height: 630, alt: TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [SHARE_IMAGE],
  },
};

export default function BecomeAmbassadorLayout({ children }) {
  return children;
}
