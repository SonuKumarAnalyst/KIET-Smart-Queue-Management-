import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-[#02324D] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* INSTITUTIONAL BRAND */}
          <div className="md:col-span-5">
            <div className="inline-flex items-center bg-white rounded-xl px-3 py-2 shadow-xs">
              <img
                src="/assets/kiet-university-logo.jpg"
                alt="KIET Deemed to be University"
                className="h-10 w-auto object-contain"
              />
            </div>
            <h3 className="mt-4 font-display text-lg font-bold tracking-tight text-white">
              KIET CampusFlow
            </h3>
            <p className="mt-1 text-xs font-semibold uppercase tracking-widest text-[#F36621]">
              Discover. Prepare. Access. Track.
            </p>
            <p className="mt-3 text-sm text-white/75 leading-relaxed max-w-sm">
              Unified Campus Service Management Platform for KIET Deemed to be
              University, Ghaziabad, Uttar Pradesh, India.
            </p>
          </div>

          {/* PLATFORM LINKS */}
          <div className="md:col-span-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-white/60 mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li>
                <Link to="/" className="hover:text-[#F36621] transition-colors">
                  Overview
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-[#F36621] transition-colors">
                  About CampusFlow
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#F36621] transition-colors">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/signup" className="hover:text-[#F36621] transition-colors">
                  Create account
                </Link>
              </li>
            </ul>
          </div>

          {/* CAPABILITIES */}
          <div className="md:col-span-4">
            <h4 className="text-xs font-bold uppercase tracking-widest text-white/60 mb-4">
              Built for Campus Operations
            </h4>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li>Real-time digital service queues &amp; live ETA</li>
              <li>Scheduled appointments &amp; self-service helpdesk</li>
              <li>QR-based guest entry &amp; staff video consultations</li>
              <li>Department analytics &amp; administrative audit logs</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/60">
          <p>
            &copy; {new Date().getFullYear()} KIET CampusFlow · KIET Deemed to be University, Ghaziabad
          </p>
          <p>Unified Campus Service Management Platform</p>
        </div>
      </div>
    </footer>
  );
}
