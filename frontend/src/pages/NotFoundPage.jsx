import { Link } from "react-router-dom";
import { Button } from "../components/common";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-surface p-6">
      <div className="max-w-md w-full rounded-xl bg-white border border-slate-200 p-8 text-center shadow-sm">
        <p className="text-sm font-semibold text-brand-700">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-900">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The page you requested does not exist or has moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/dashboard">
            <Button>Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}
