import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import AdminAuditLogs from './AdminAuditLogs';

export default function AdminSettings() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="border-b border-[#27272E] pb-5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D95D24]">
          Security &amp; Governance
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-[#FAF7F2] sm:text-3xl">
          Settings &amp; Audit Trail
        </h1>
        <p className="mt-1 text-sm text-[#A1A1AA]">
          Active administrator session, security posture, and full administrative audit log.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
          <div className="flex items-center gap-2 border-b border-[#27272E] pb-3">
            <ShieldCheck className="h-4 w-4 text-[#D95D24]" aria-hidden="true" />
            <h2 className="font-display text-base font-semibold text-[#FAF7F2]">
              Current Administrator Session
            </h2>
          </div>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[#A1A1AA]">Full Name</dt>
              <dd className="font-semibold text-[#FAF7F2]">{user?.fullName || '--'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#A1A1AA]">Username</dt>
              <dd className="font-mono text-[#FAF7F2]">@{user?.username || '--'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#A1A1AA]">Email</dt>
              <dd className="font-mono text-[#FAF7F2]">{user?.email || '--'}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#A1A1AA]">Authority</dt>
              <dd className="font-mono font-semibold text-[#FDBA74]">ROLE_ADMIN (DB-Verified)</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-[#27272E] bg-[#16161B] p-5">
          <h2 className="border-b border-[#27272E] pb-3 font-display text-base font-semibold text-[#FAF7F2]">
            Owner Provisioning &amp; Revocation
          </h2>
          <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">
            Public sign-up always assigns <code className="text-[#FAF7F2]">STUDENT</code>. Promote or revoke an existing account directly in TiDB Cloud / MySQL using parameterized SQL:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-[#27272E] bg-[#0F0F12] p-3 font-mono text-[11px] text-[#E4E4E7]">
{`-- Promote owner account:
UPDATE users SET role = 'ADMIN'
WHERE LOWER(email) = LOWER('<owner-email>') AND is_active = TRUE;

-- Revoke admin access:
UPDATE users SET role = 'STUDENT'
WHERE LOWER(email) = LOWER('<email>');`}
          </pre>
        </section>
      </div>

      <AdminAuditLogs />
    </div>
  );
}
