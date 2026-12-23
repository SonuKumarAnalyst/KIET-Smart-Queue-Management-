import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { Button } from "../components/ui";

export default function NotFound() {
  return (
    <main className="min-h-[82vh] flex items-center justify-center px-6 py-16 bg-[var(--bg-primary)] cf-ambient-mesh">
      <div className="cf-glass-strong max-w-md w-full p-8 sm:p-10 text-center">
        <div className="mx-auto mb-5 w-14 h-14 rounded-2xl bg-[#02324D]/10 dark:bg-sky-400/15 text-[#02324D] dark:text-sky-300 flex items-center justify-center">
          <Compass size={26} />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#F36621]">
          Error 404
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          The KIET CampusFlow page you requested doesn&apos;t exist or may have moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/">
            <Button variant="primary">
              <ArrowLeft size={16} /> Return to Home
            </Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
