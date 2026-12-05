import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <span className="text-5xl">🫧</span>
      <h1 className="display-title text-xl font-bold text-[#111113]">
        Страница не найдена
      </h1>
      <p className="max-w-[260px] text-xs text-[#86868B]">
        Возможно, карточка истекла или ссылка устарела. Вернитесь в ленту — там всё
        живое.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-full bg-[#111113] px-5 py-2.5 text-xs font-semibold text-white"
      >
        В ленту
      </Link>
    </div>
  );
}
