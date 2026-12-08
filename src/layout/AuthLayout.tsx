import type { ReactNode } from "react";
import { Outlet } from "react-router-dom";
import authBoard from "../assets/auth-board.svg";
import tasklineLogo from "../assets/taskline-logo.svg";

interface AuthLayoutProps {
  children?: ReactNode;
}

/** Shared visual shell for auth screens; forms and session handling live outside it. */
export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="grid h-dvh overflow-hidden bg-surface md:grid-cols-[minmax(0,7fr)_minmax(0,11fr)] min-[1440px]:grid-cols-[560px_minmax(0,1fr)]">
      <aside className="relative hidden min-h-0 flex-col overflow-hidden bg-nav px-12 py-10 text-primary-ink md:flex">
        <div className="inline-flex items-center gap-2.5" aria-label="Taskline">
          <img src={tasklineLogo} alt="" width={28} height={28} />
          <span className="text-sm font-bold tracking-[.16em]">TASKLINE</span>
        </div>

        <img
          src={authBoard}
          alt=""
          width={464}
          height={290}
          className="mt-9 block h-auto min-h-0 w-full object-contain object-top"
        />

        <h2 className="mt-auto! max-w-[400px] text-[34px] leading-10 font-semibold tracking-[-.025em]">
          Plan the work.
          <br />
          Watch it move.
        </h2>
        <p className="mt-3! max-w-[380px] text-[15px] leading-[22px] text-nav-ink opacity-80">
          Boards, lists and calendars for small teams, with the budget always in view.
        </p>
        <footer className="mt-10 flex gap-4 text-cap leading-5 text-nav-muted">
          <span>
            An <b className="font-semibold text-gold">Aforium Academy</b> project
          </span>
          <span>© 2026 Aforium</span>
        </footer>
      </aside>

      <main className="flex min-h-0 min-w-0 items-center-safe justify-center overflow-y-auto p-6 [&_:focus-visible]:outline-gold-ink! md:p-12">
        <div className="flex w-full max-w-[400px] shrink-0 flex-col gap-[18px]">
          {children ?? <Outlet />}
        </div>
      </main>
    </div>
  );
}
