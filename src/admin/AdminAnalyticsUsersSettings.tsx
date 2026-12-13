import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  ExternalLink,
  History,
  Plus,
  Shield,
} from 'lucide-react';
import type {
  AdminUser,
  AnalyticsOverview,
  AuditLogEntry,
  IntegrationStatus,
  StaffPermission,
  UserRole,
} from '../shared/types';
import { ALL_STAFF_PERMISSIONS } from '../shared/validators';
import { api } from '../lib/api';
import { useAdminUser } from './session';
import { PageHeader, PrimaryButton, inputClass } from './ui/kit';

export function AdminAnalyticsPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .getAnalytics(days)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics.'))
      .finally(() => setLoading(false));
  }, [days]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#24282E]">Website Analytics (GA4)</h1>
          <p className="text-sm text-[#43464d] mt-1">
            Simplified visitor, page view, phone click, email click, and enquiry submission reporting.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  days === d ? 'bg-white text-[#24282E] shadow-sm' : 'text-[#43464d]'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
          <a
            href="https://analytics.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#24282E] hover:bg-slate-50"
          >
            <span>Open Google Analytics</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#1B3147]" aria-hidden="true" />
          </a>
        </div>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      {loading ? (
        <div className="rounded-xl bg-white border border-slate-200 p-8 text-sm text-[#43464d]">
          Loading GA4 analytics...
        </div>
      ) : data && !data.configured ? (
        <div className="rounded-xl bg-white border border-slate-200 p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-sky-50 text-[#1B3147] flex items-center justify-center">
            <BarChart3 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#24282E]">Google Analytics 4 Not Connected Yet</h2>
          <p className="text-sm text-[#43464d] max-w-xl mx-auto leading-relaxed">{data.message}</p>
          <div className="max-w-lg mx-auto text-left rounded-lg bg-[#F8F6F1] border border-slate-200 p-4 text-xs text-[#32343a] space-y-1.5">
            <p className="font-semibold text-[#24282E]">Required configuration:</p>
            <p>1. Set <code className="font-mono-tabular">VITE_GA4_MEASUREMENT_ID</code> (e.g. G-XXXXXXXXXX) for public event tracking (`page_view`, `phone_click`, `email_click`, `generate_lead`, `whatsapp_click`).</p>
            <p>2. Set <code className="font-mono-tabular">GA4_PROPERTY_ID</code> and <code className="font-mono-tabular">GA4_SERVICE_ACCOUNT_JSON</code> on the server to pull live reports here.</p>
          </div>
        </div>
      ) : data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: 'Visitors', value: data.totals.activeUsers },
              { label: 'Page Views', value: data.totals.pageViews },
              { label: 'Phone Clicks', value: data.totals.phoneClicks },
              { label: 'Email Clicks', value: data.totals.emailClicks },
              { label: 'WhatsApp Clicks', value: data.totals.whatsappClicks },
              { label: 'Form Leads', value: data.totals.leadSubmissions },
            ].map((m) => (
              <div key={m.label} className="rounded-xl bg-white border border-slate-200 p-5">
                <p className="text-xs text-[#43464d]">{m.label}</p>
                <p className="text-2xl font-bold text-[#24282E] tabular-nums mt-1">{m.value ?? 0}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#24282E]">Popular Pages</h2>
              {data.topPages.map((p) => (
                <div key={p.path} className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-mono-tabular text-xs text-[#32343a] truncate">{p.path}</span>
                  <span className="font-semibold tabular-nums">{p.views}</span>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#24282E]">Traffic Sources</h2>
              {data.trafficSources.map((s) => (
                <div key={s.source} className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 last:border-0">
                  <span className="text-[#32343a]">{s.source}</span>
                  <span className="font-semibold tabular-nums">{s.sessions}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AdminUsersAuditPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [showNewUser, setShowNewUser] = useState(false);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [permissions, setPermissions] = useState<StaffPermission[]>(['inquiries', 'content']);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const [uRes, lRes] = await Promise.all([api.getUsers(), api.getAuditLogs(150)]);
      setUsers(uRes.users);
      setLogs(lRes.logs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Administrator access required.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.createUser({ email, displayName, password, role, permissions });
      setMessage(`Created ${role} account for ${displayName}.`);
      setEmail('');
      setDisplayName('');
      setPassword('');
      setShowNewUser(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create user.');
    }
  }

  async function toggleUserActive(user: AdminUser) {
    setError('');
    setMessage('');
    try {
      await api.updateUser(user.id, { isActive: !user.isActive });
      setMessage(`${user.displayName} is now ${!user.isActive ? 'active' : 'deactivated'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user.');
    }
  }

  function togglePermission(perm: StaffPermission) {
    setPermissions((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#24282E]">Team Members &amp; Audit History</h1>
          <p className="text-sm text-[#43464d] mt-1">
            Create administrator or staff member logins so every customer service request records who attended to it.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewUser((prev) => !prev)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123f86] hover:bg-[#0f3470] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Member</span>
        </button>
      </div>

      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      {showNewUser && (
        <form onSubmit={handleCreateUser} className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#24282E]">Create Team Member Account</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Member Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Sarah Jenkins"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email</label>
              <input
                type="email"
                required
                placeholder="sarah@artisanhomeservices.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password (5+ chars)</label>
              <input
                type="password"
                required
                minLength={5}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="staff">Team Member (Staff)</option>
                <option value="admin">Administrator (Full Access)</option>
              </select>
            </div>
          </div>

          {role === 'staff' && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-[#24282E]">Allowed Modules:</p>
              <div className="flex flex-wrap gap-3">
                {ALL_STAFF_PERMISSIONS.map((perm) => (
                  <label key={perm} className="inline-flex items-center gap-1.5 text-xs capitalize cursor-pointer">
                    <input
                      type="checkbox"
                      checked={permissions.includes(perm)}
                      onChange={() => togglePermission(perm)}
                    />
                    <span>{perm === 'inquiries' ? 'Service Requests' : perm}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowNewUser(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm">
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#123f86] px-6 py-2 text-sm font-semibold text-white">
              Create Member
            </button>
          </div>
        </form>
      )}

      {/* Members Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#1B3147]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#24282E]">Team Members</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-[#43464d] border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Permissions</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#24282E]">{u.displayName}</p>
                  <p className="text-xs text-[#43464d]">{u.email}</p>
                </td>
                <td className="px-4 py-3 capitalize font-medium">{u.role}</td>
                <td className="px-4 py-3 text-xs text-[#43464d]">
                  {u.role === 'admin' ? 'All modules + Members & Audit' : u.permissions.join(', ') || 'None'}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      u.isActive ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {u.isActive ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleUserActive(u)}
                    className="px-3 py-1 rounded border border-slate-300 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    {u.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Immutable Audit History */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <History className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#24282E]">Server-Side Audit History</h2>
        </div>
        {logs.length === 0 ? (
          <p className="p-6 text-sm text-[#43464d]">No audit events recorded yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-[#43464d] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 text-xs font-mono-tabular whitespace-nowrap text-[#43464d]">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="font-semibold text-[#24282E]">{log.actorName}</span>{' '}
                    <span className="text-xs text-[#43464d] capitalize">({log.actorRole})</span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono-tabular text-[#1B3147]">{log.action}</td>
                  <td className="px-4 py-3 text-sm text-[#32343a]">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const user = useAdminUser();
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [teamMessage, setTeamMessage] = useState('');
  const [teamError, setTeamError] = useState('');

  useEffect(() => {
    api.getIntegrations().then((res) => setStatus(res.status)).catch(() => {});
  }, []);

  const rows = status
    ? [
        {
          name: 'Database',
          ok: status.databaseConnected,
          state: status.databaseConnected ? 'Ready' : 'Needs setup',
          detail: status.databaseConnected
            ? 'Changes on the live website are saved.'
            : 'This computer is using a temporary copy. The published site uses its own database.',
        },
        {
          name: 'Customer email',
          ok: status.resendConfigured,
          state: status.resendConfigured ? 'Ready' : 'Needs setup',
          detail: status.resendConfigured
            ? `Mail can send from ${status.resendFromEmail}.`
            : 'Booking emails are not turned on yet.',
        },
        {
          name: 'Visitor reports',
          ok: status.ga4MeasurementConfigured && status.ga4DataApiConfigured,
          state: status.ga4DataApiConfigured ? 'Ready' : 'Needs setup',
          detail: 'Google visitor numbers show on the Analytics page when this is connected.',
        },
        {
          name: 'Live chat',
          ok: status.paviorConfigured,
          state: status.paviorConfigured ? 'Ready' : 'Not connected',
          detail: status.paviorConfigured ? 'Live chat is on.' : 'Live chat is not connected.',
        },
        {
          name: 'WhatsApp',
          ok: status.whatsappConfigured,
          state: status.whatsappConfigured ? 'Ready' : 'Not connected',
          detail: status.whatsappConfigured ? 'WhatsApp link is on the website.' : 'WhatsApp is hidden until a number is added.',
        },
        {
          name: 'Uptime checks',
          ok: false,
          state: 'Not connected',
          detail: 'No uptime checker is connected yet.',
        },
      ]
    : [];

  async function savePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordMessage('');
    if (password.length < 5) {
      setPasswordMessage('Use at least 5 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setPasswordMessage('The two passwords do not match.');
      return;
    }
    try {
      await api.updateUser(user.id, { password });
      setPassword('');
      setConfirmPassword('');
      setPasswordMessage('Password saved.');
    } catch (err) {
      setPasswordMessage(err instanceof Error ? err.message : 'The password could not be saved.');
    }
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    setTeamMessage('');
    setTeamError('');
    try {
      await api.createUser({
        email: memberEmail,
        displayName: memberName,
        password: memberPassword,
        role: 'staff',
        permissions: ['inquiries', 'content'],
      });
      setMemberName('');
      setMemberEmail('');
      setMemberPassword('');
      setTeamMessage('Team member added. They can sign in with that email.');
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Could not add this person.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Change your password, add someone to the team, and see what is connected." />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form onSubmit={savePassword} className="space-y-4 rounded-3xl bg-white p-6 shadow-[0_16px_40px_-28px_rgba(18,63,134,0.65)] ring-1 ring-[#e6edf7]">
          <h2 className="text-lg font-semibold text-[#172033]">Change password</h2>
          {user.role === 'admin' ? (
            <>
              <label className="block text-sm font-medium text-[#172033]">
                New password
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-medium text-[#172033]">
                Type it again
                <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
              {passwordMessage && <p className="text-sm text-[#123f86]">{passwordMessage}</p>}
              <PrimaryButton type="submit">Save password</PrimaryButton>
            </>
          ) : (
            <p className="text-sm text-[#5c6b84]">Only the owner can change passwords from this screen.</p>
          )}
        </form>

        <form onSubmit={addMember} className="space-y-4 rounded-3xl bg-white p-6 shadow-[0_16px_40px_-28px_rgba(18,63,134,0.65)] ring-1 ring-[#e6edf7]">
          <h2 className="text-lg font-semibold text-[#172033]">Add a team member</h2>
          <p className="text-sm text-[#5c6b84]">They can sign in and help with bookings and page edits. The full list and history stay under Team.</p>
          {user.role === 'admin' ? (
            <>
              <label className="block text-sm font-medium text-[#172033]">
                Name
                <input value={memberName} onChange={(event) => setMemberName(event.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-medium text-[#172033]">
                Email
                <input type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-medium text-[#172033]">
                Password
                <input type="password" value={memberPassword} onChange={(event) => setMemberPassword(event.target.value)} className={`${inputClass} mt-1.5`} />
              </label>
              {teamMessage && <p className="text-sm text-emerald-800">{teamMessage}</p>}
              {teamError && <p className="text-sm text-rose-700">{teamError}</p>}
              <PrimaryButton type="submit">Add member</PrimaryButton>
            </>
          ) : (
            <p className="text-sm text-[#5c6b84]">Only the owner can add people. This form does not save for a team login.</p>
          )}
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rows.map((row) => (
          <div key={row.name} className="rounded-3xl bg-white p-5 shadow-[0_16px_40px_-28px_rgba(18,63,134,0.65)] ring-1 ring-[#e6edf7]">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold text-[#172033]">{row.name}</h2>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${row.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-[#fff6d4] text-[#8a6200]'}`}>
                {row.ok ? 'Ready' : 'Needs setup'}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#5c6b84]">{row.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminMonitoringPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#24282E]">Website Monitoring</h1>
        <p className="text-sm text-[#43464d] mt-1">
          Reserved space for future uptime and incident monitoring integration.
        </p>
      </div>

      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
          <Activity className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="font-display text-xl font-bold text-[#24282E]">Monitoring Not Configured / Inactive</h2>
        <p className="text-sm text-[#43464d] max-w-xl mx-auto leading-relaxed">
          External uptime monitoring and incident alerting are not included in this build phase. No uptime percentages or automated incident alerts are active. This section is reserved for post-launch configuration.
        </p>
      </div>
    </div>
  );
}
