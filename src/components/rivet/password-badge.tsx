import { Shield } from "lucide-react";
import { passwordMark, type Member, type PasswordMark } from "@/lib/work/model";

const LOOK: Record<Exclude<PasswordMark, "">, { className: string; label: string }> = {
  good: { className: "text-[#16a34a]", label: "Password is current" },
  due: { className: "text-[#d97706]", label: "Password is older than 90 days and needs to be changed" },
  fresh: { className: "text-[#dc2626]", label: "Has not changed the first password yet" },
  off: { className: "text-[#94a3b8]", label: "Disabled user" },
};

export function PasswordBadge({ member }: { member: Pick<Member, "role" | "disabled" | "mustChangePassword" | "passwordChangedAt"> }) {
  const mark = passwordMark(member);
  if (!mark) return null;
  const look = LOOK[mark];
  return (
    <span title={look.label} aria-label={look.label} className={`inline-flex shrink-0 ${look.className}`}>
      <Shield className="size-3.5" fill="currentColor" />
    </span>
  );
}
