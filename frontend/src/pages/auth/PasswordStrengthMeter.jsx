import { Check, Circle } from "lucide-react";

const RULES = [
  { label: "10+ chars", test: (pw) => pw.length >= 10 },
  { label: "Uppercase", test: (pw) => /[A-Z]/.test(pw) },
  { label: "Lowercase", test: (pw) => /[a-z]/.test(pw) },
  { label: "Number", test: (pw) => /\d/.test(pw) },
  { label: "Symbol", test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

export default function PasswordStrengthMeter({ password = "" }) {
  if (!password) return null;

  const passedCount = RULES.filter((r) => r.test(password)).length;
  const pct = (passedCount / RULES.length) * 100;
  const barColor =
    passedCount <= 2
      ? "bg-red-500"
      : passedCount <= 4
        ? "bg-amber-500"
        : "bg-emerald-500";

  return (
    <div className="mt-2 space-y-2" aria-live="polite">
      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <span
              key={rule.label}
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                ok
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {ok ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Circle className="h-2.5 w-2.5" aria-hidden="true" />
              )}
              <span>{rule.label}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
