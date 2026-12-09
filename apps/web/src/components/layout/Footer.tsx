import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#000055] text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-200/80">
              East West University
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-indigo-100/80">
              Verified academic &amp; early-career network uniting Capstone, Internships, Alumni
              Mentorship, and Faculty Research on one platform.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-white">Platform Areas</p>
              <ul className="space-y-2 text-indigo-100/75">
                <li>
                  <Link to="/areas/capstone" className="hover:text-white">
                    Capstone Hub
                  </Link>
                </li>
                <li>
                  <Link to="/areas/career" className="hover:text-white">
                    Career &amp; Internships
                  </Link>
                </li>
                <li>
                  <Link to="/areas/alumni" className="hover:text-white">
                    Alumni &amp; Meetups
                  </Link>
                </li>
                <li>
                  <Link to="/areas/research" className="hover:text-white">
                    Research &amp; Labs
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-white">Get Started</p>
              <ul className="space-y-2 text-indigo-100/75">
                <li>
                  <Link to="/login" className="hover:text-white">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/signup" className="hover:text-white">
                    Create account
                  </Link>
                </li>
                <li>
                  <Link to="/confirm-email" className="hover:text-white">
                    Confirm email
                  </Link>
                </li>
                <li>
                  <Link to="/forgot-password" className="hover:text-white">
                    Password recovery
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="font-semibold text-white">Standards</p>
              <ul className="space-y-2 text-indigo-100/75">
                <li>Verified `@std.ewubd.edu` &amp; `@ewubd.edu` onboarding</li>
                <li>Append-only audit logging</li>
                <li>CSE-347 · EWU Campus Portal</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 border-t border-white/15 pt-8">
          <p className="text-4xl font-extrabold italic tracking-tight text-white/95 sm:text-6xl">
            EWU IUCCARP
          </p>
          <p className="mt-2 text-xs text-indigo-200/70">
            Integrated University Capstone, Career, Alumni &amp; Research Portal · East West
            University
          </p>
        </div>
      </div>
    </footer>
  );
}
