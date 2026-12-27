"use client";
import {useAdminAuth} from "@/lib/adminAuth";
import Logo from "@/components/Logo";

export default function AdminLayout({children}: {children: React.ReactNode}) {
  const {ready, failed} = useAdminAuth();

  if (failed) {
    return (
      <div className="admin-ui h-screen bg-zinc-100 flex flex-col items-center justify-center gap-6 px-6 text-center">
        <p className="text-body text-zinc-600">
          Couldn&apos;t connect to the vehicle library. Check the internet connection and try again.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-xl bg-zinc-900 px-6 py-4 text-body font-semibold text-white"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!ready) {
    return <div className="h-screen bg-zinc-100" />;
  }

  return (
    <div className="admin-ui admin-scroll h-screen scroll-container bg-zinc-100">
      <header className="flex items-center px-6 py-4 bg-white border-b border-zinc-200 sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <Logo className="w-20 h-auto" />
          <p className="font-bebas text-2xl tracking-widest text-zinc-900">
            Vehicle Manager
          </p>
        </div>
      </header>
      <main className="px-6 py-8 max-w-5xl mx-auto">{children}</main>
    </div>
  );
}
