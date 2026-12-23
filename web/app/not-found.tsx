import Link from "next/link";

export default function NotFound() {
  return (
    <main className="p-6 sm:p-10">
      <h1 className="text-2xl font-normal">This page does not exist</h1>
      <p className="mt-2">
        <Link href="/" className="text-brand-text underline underline-offset-4">
          See all clinics
        </Link>
      </p>
    </main>
  );
}
