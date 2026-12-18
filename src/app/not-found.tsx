import Link from "next/link";
import { translate } from "@/lib/i18n";
import { getServerLocale } from "@/lib/i18n/server";

export default async function NotFound() {
  const locale = await getServerLocale();
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="text-5xl">🫧</span>
      <h1 className="display-title text-xl font-bold text-[#111113]">
        {translate(locale, "notfound.title")}
      </h1>
      <p className="max-w-[260px] text-xs text-[#86868B]">
        {translate(locale, "notfound.text")}
      </p>
      <Link
        href="/"
        className="mt-2 rounded-full bg-[#111113] px-5 py-2.5 text-xs font-semibold text-white"
      >
        {translate(locale, "notfound.action")}
      </Link>
    </div>
  );
}
