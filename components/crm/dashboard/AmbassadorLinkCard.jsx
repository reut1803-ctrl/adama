"use client";

// כרטיס הקישור לעמוד ההרשמה החיצוני של השגרירים.
//
// העמוד פתוח לכל אחד ואינו דורש התחברות. מכאן מעתיקים אותו, פותחים
// אותו לבדיקה, או שולחים אותו ישירות בוואטסאפ.

import { useEffect, useState } from "react";
import { Link2, Copy, Check, ExternalLink, MessageCircle } from "lucide-react";
import { writeToClipboard } from "@/components/crm/ui/CopyStaffButton";

export default function AmbassadorLinkCard() {
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
    setUrl(`${window.location.origin}${base}/become-ambassador/`);
  }, []);

  const handleCopy = async () => {
    if (!url) return;
    if (await writeToClipboard(url)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareText = url
    ? `רוצה להיות שגריר/ה במאגר אדמה?\nלא צריך להיות מומחה — צריך להיות מישהו שאנשים מספרים לו דברים.\n\n${url}`
    : "";

  return (
    <>
      <h2 className="mt-8 mb-3 flex items-center gap-1.5 text-[15px] font-bold text-[#3A2E26]">
        <Link2 size={17} /> טופס הרשמה לשגרירים
      </h2>

      <div className="rounded-3xl border border-[#CCBDAB] bg-white p-4 shadow-[0_4px_18px_rgba(58,51,53,0.06)]">
        <p className="text-[13px] leading-relaxed text-[#7C6E60]">
          עמוד פתוח, בלי צורך בהתחברות. מי שממלא אותו מגיע לתיבת הפניות שמתחת,
          ואפשר לאשר אותו/ה משם. אישור כאן אינו פותח גישה למערכת — ההרשאות
          ממשיכות להינתן ברשימת ההרשאות בלבד.
        </p>

        <p
          dir="ltr"
          className="mt-3 truncate rounded-2xl bg-[#F5EFE6] px-3 py-2.5 text-left text-[12px] text-[#3A2E26]"
        >
          {url || "..."}
        </p>

        <div className="mt-2 flex gap-2">
          <button
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#844442] px-3 py-2.5 text-[13px] font-semibold text-white transition active:scale-95"
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? "הועתק" : "העתקת הקישור"}
          </button>
          <a
            href={url || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#CCBDAB] bg-white px-3 py-2.5 text-[13px] font-semibold text-[#3A2E26] transition active:scale-95"
          >
            <ExternalLink size={15} /> פתיחה
          </a>
        </div>

        <a
          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex items-center justify-center gap-1.5 rounded-2xl bg-[#62826B] px-3 py-2.5 text-[13px] font-semibold text-white transition active:scale-95"
        >
          <MessageCircle size={15} /> שליחה בוואטסאפ
        </a>
      </div>
    </>
  );
}
