import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Languages,
  Loader2,
  MapPin,
  Radar,
  ShieldAlert,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { fetchComplaintById, updateComplaintRecord } from '../lib/api';
import {
  formatConfidence,
  formatTimestamp,
  getSeverityStyle,
  getStatusStyle,
} from '../lib/format';
import { MUNICIPAL_DEPARTMENTS, TICKET_STATUSES } from '../constants.js';

export function TicketDetailsPage() {
  const { ticketId } = useParams();

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  const [selectedStatus, setSelectedStatus] = useState('Submitted');
  const [selectedDepartment, setSelectedDepartment] = useState('Roads Department');
  const [officerName, setOfficerName] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    if (!ticketId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setSaveMessage(null);
    setSaveError(null);
    setNote('');

    fetchComplaintById(ticketId)
      .then((data) => {
        if (!active) return;
        setTicket(data);
        setSelectedStatus(data.status);
        setSelectedDepartment(data.department);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load ticket details.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ticketId]);

  function copyTicketId() {
    if (!ticket?.ticket_id || !navigator.clipboard) return;
    navigator.clipboard.writeText(ticket.ticket_id).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

  async function handleUpdate(e) {
    e.preventDefault();
    if (!ticket) return;

    setSaveMessage(null);
    setSaveError(null);

    const statusChanged = selectedStatus !== ticket.status;
    const deptChanged = selectedDepartment !== ticket.department;
    const noteProvided = note.trim().length > 0;

    if (!statusChanged && !deptChanged && !noteProvided) {
      setSaveError('Change the status, select a different department, or add a dispatch note.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateComplaintRecord(ticket.ticket_id, {
        status: statusChanged ? selectedStatus : undefined,
        department: deptChanged ? selectedDepartment : undefined,
        note: noteProvided ? note.trim() : undefined,
        actor: officerName.trim() || 'Municipal Officer',
      });
      setTicket(updated);
      setSelectedStatus(updated.status);
      setSelectedDepartment(updated.department);
      setNote('');
      setSaveMessage('Ticket updated and logged in status history.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save ticket update.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="h-5 w-44 bg-[#E2E8F0] rounded animate-pulse" />
        <div className="h-40 cl-card animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-80 cl-card animate-pulse" />
          <div className="lg:col-span-5 h-80 cl-card animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="cl-card p-8 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-[#B91C1C] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-[#0B1324]">Ticket not found</h1>
          <p className="text-sm text-[#475569]">{error || 'This ticket ID does not exist.'}</p>
          <div className="pt-2">
            <Link
              to="/dashboard"
              className="inline-block px-4 py-2 text-sm font-semibold rounded-lg cl-btn-primary"
            >
              Return to Command Center
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sev = getSeverityStyle(ticket.severity);
  const stat = getStatusStyle(ticket.status);
  const riskFactors = Array.isArray(ticket.risk_factors) ? ticket.risk_factors : [];
  const duplicateCandidates = Array.isArray(ticket.duplicate_candidates)
    ? ticket.duplicate_candidates
    : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8 cl-page-enter">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 font-medium text-[#475569] hover:text-[#0B1324]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Command Center</span>
          </Link>
          <span className="text-[#CBD5E1]" aria-hidden="true">
            /
          </span>
          <span className="font-mono font-semibold text-[#0B1324]">{ticket.ticket_id}</span>
        </div>

        <Link
          to={`/analysis/${ticket.ticket_id}`}
          className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
        >
          View Citizen Analysis Receipt
        </Link>
      </div>

      {/* Ticket Summary Header */}
      <section className="cl-card overflow-hidden">
        <div aria-hidden="true" className={`h-1.5 w-full bg-gradient-to-r ${sev.stripe}`} />
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#475569]">
            <button
              type="button"
              onClick={copyTicketId}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] font-mono font-semibold text-[#0B1324] hover:bg-[#E2E8F0] transition-colors"
              title="Copy ticket ID"
            >
              <span>{ticket.ticket_id}</span>
              {copied ? (
                <Check className="w-3 h-3 text-[#15803D]" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3 text-[#475569]" aria-hidden="true" />
              )}
            </button>
            <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${sev.badge}`}>
              {ticket.severity} ({sev.priorityRank})
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] font-medium text-[#334155]">
              {ticket.category}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${stat.badge}`}>
              {ticket.status}
            </span>
            <span className="font-mono tabular-nums">
              Submitted {formatTimestamp(ticket.created_at)}
            </span>
          </div>

          <h1
            className="mt-4 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1324]"
            style={{ textWrap: 'balance' }}
          >
            {ticket.complaint_summary}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <span className="font-medium text-[#0B1324]">{ticket.department}</span>
            </span>
            {ticket.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#475569]" aria-hidden="true" />
                <span>{ticket.location}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-[#475569]" aria-hidden="true" />
              <span>{ticket.detected_language}</span>
            </span>
            <span className="font-mono text-xs text-[#475569] tabular-nums">
              AI Confidence: {formatConfidence(ticket.confidence)}
            </span>
          </div>
        </div>
      </section>

      {/* Main Two-Column Officer Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Full Complaint Evidence & AI Intelligence */}
        <div className="lg:col-span-7 space-y-6">
          {/* Severity Reasoning & Risk Factors */}
          <section className="cl-card p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
              <ShieldAlert className={`w-4 h-4 ${sev.text}`} aria-hidden="true" />
              <h2>Severity Assignment &amp; Reasoning</h2>
            </div>

            <div className={`mt-4 p-4 rounded-xl border ${sev.surface} ${sev.border}`}>
              <p className={`text-xs font-semibold ${sev.text}`}>
                {ticket.severity} Priority — One-Line Reason
              </p>
              <p className="mt-1 text-sm text-[#0B1324] leading-relaxed">{ticket.severity_reason}</p>
            </div>

            {riskFactors.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-[#475569]">Risk &amp; Impact Factors</p>
                <ul className="mt-2 space-y-1.5 text-sm text-[#334155]">
                  {riskFactors.map((factor, idx) => (
                    <li
                      key={`${idx}-${factor}`}
                      className="flex items-start gap-2.5 px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      <span className="text-[#1D4ED8] font-bold" aria-hidden="true">
                        •
                      </span>
                      <span>{factor}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-5 p-4 rounded-xl bg-[#EFF6FF]/70 border border-[#BFDBFE]">
              <p className="text-xs font-semibold text-[#1E40AF]">
                Recommended Civic Action (Advisory)
              </p>
              <p className="mt-1 text-sm font-medium text-[#0B1324] leading-relaxed">
                {ticket.recommended_action}
              </p>
            </div>

            {ticket.uncertainty_note && (
              <div className="mt-4 pt-4 border-t border-[#E2E8F0]">
                <p className="text-xs font-semibold text-[#A16207]">AI Uncertainty Note</p>
                <p className="mt-1 text-sm text-[#475569]">{ticket.uncertainty_note}</p>
              </div>
            )}
          </section>

          {/* Original Citizen Text */}
          <section className="cl-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0B1324]">Original Citizen Complaint</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-xs font-medium text-[#334155]">
                Language: {ticket.detected_language}
              </span>
            </div>
            <p className="mt-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
              {ticket.original_description}
            </p>
          </section>

          {/* Attached Photograph & Visual Observations */}
          {ticket.image_url && (
            <section className="cl-card p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
                <Eye className="w-4 h-4 text-[#475569]" aria-hidden="true" />
                <h2>Submitted Photograph &amp; Visual Evidence</h2>
              </div>
              <div className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#0B1324]">
                <SafeImage
                  src={ticket.image_url}
                  alt={`Complaint photograph for ${ticket.ticket_id}`}
                  className="w-full max-h-[420px] object-contain mx-auto"
                  fallbackTitle="Submitted complaint photograph"
                />
              </div>
              {ticket.visual_observations && (
                <div>
                  <p className="text-xs font-semibold text-[#475569]">AI Visual Observations</p>
                  <p className="mt-1 text-sm text-[#334155] leading-relaxed">
                    {ticket.visual_observations}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Duplicate Radar */}
          <section className="cl-card p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
              <Radar className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <h2>Duplicate Radar Review</h2>
            </div>

            {duplicateCandidates.length > 0 ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-[#C2410C] p-3 rounded-lg bg-[#FFF7ED] border border-[#FED7AA]">
                  Potentially related tickets identified for officer comparison. Records are never
                  auto-merged or deleted.
                </p>
                <div className="space-y-2.5">
                  {duplicateCandidates.map((dup) => (
                    <div
                      key={dup.ticket_id}
                      className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/tickets/${dup.ticket_id}`}
                          className="font-mono text-sm font-semibold text-[#1D4ED8] hover:underline"
                        >
                          {dup.ticket_id}
                        </Link>
                        <span className="font-mono text-xs font-medium text-[#475569] tabular-nums">
                          {Math.round(dup.similarity_score * 100)}% similarity
                          {dup.status ? ` · ${dup.status}` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#334155]">{dup.reason}</p>
                      {dup.summary && (
                        <p className="mt-1 text-xs text-[#475569]">Summary: {dup.summary}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-[#475569]">
                No similar existing complaints were flagged for this ticket.
              </p>
            )}
          </section>
        </div>

        {/* Right: Officer Controls & Status History */}
        <div className="lg:col-span-5 space-y-6">
          {/* Update Status / Reassign Department Form */}
          <section className="cl-card p-6 border-t-4 border-t-[#1D4ED8]">
            <h2 className="font-display text-base font-semibold text-[#0B1324]">
              Officer Triage &amp; Dispatch Controls
            </h2>
            <p className="mt-1 text-xs text-[#475569]">
              Update lifecycle status or reassign municipal department. All changes persist to the
              database and dashboard immediately.
            </p>

            <form onSubmit={handleUpdate} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="ticket-status-select"
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Ticket Status
                </label>
                <select
                  id="ticket-status-select"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  disabled={saving}
                  className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0B1324] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                >
                  {TICKET_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ticket-department-select"
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Assigned Department
                </label>
                <select
                  id="ticket-department-select"
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  disabled={saving}
                  className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0B1324] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                >
                  {MUNICIPAL_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="officer-name"
                  className="block text-xs font-semibold text-[#334155]"
                >
                  Officer Name <span className="font-normal text-[#475569]">(Optional)</span>
                </label>
                <input
                  id="officer-name"
                  type="text"
                  maxLength={100}
                  value={officerName}
                  onChange={(e) => setOfficerName(e.target.value)}
                  disabled={saving}
                  placeholder="e.g., Duty Officer A. Sharma"
                  className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0B1324] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor="officer-note"
                    className="block text-xs font-semibold text-[#334155]"
                  >
                    Dispatch or Review Note{' '}
                    <span className="font-normal text-[#475569]">(Optional)</span>
                  </label>
                  <span className="text-[11px] font-mono text-[#475569] tabular-nums">
                    {note.length} / 500
                  </span>
                </div>
                <textarea
                  id="officer-note"
                  rows={3}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={saving}
                  placeholder="Add field crew assignment, inspection findings, or reassignment rationale..."
                  className="mt-1.5 block w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0B1324] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]"
                >
                  {saveError}
                </div>
              )}

              {saveMessage && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex items-center gap-2 text-xs font-medium text-[#15803D]"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{saveMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg cl-btn-primary"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving Update…</span>
                  </>
                ) : (
                  <span>Save Ticket Update</span>
                )}
              </button>
            </form>
          </section>

          {/* Status & Audit History Timeline */}
          <section className="cl-card p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
              <Clock className="w-4 h-4 text-[#475569]" aria-hidden="true" />
              <h2>Status &amp; Audit History</h2>
            </div>

            <ol className="mt-4 space-y-4 border-l-2 border-[#E2E8F0] pl-4 ml-1.5">
              {(ticket.history ?? []).map((entry) => (
                <li key={entry.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8] border-2 border-white ring-1 ring-[#BFDBFE] absolute -left-[22px] top-1"
                  />
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0B1324]">
                      {entry.action_type === 'CREATED' && 'Ticket Created'}
                      {entry.action_type === 'STATUS_CHANGE' &&
                        `Status: ${entry.from_value} → ${entry.to_value}`}
                      {entry.action_type === 'DEPARTMENT_REASSIGNED' &&
                        `Reassigned: ${entry.to_value}`}
                      {entry.action_type === 'NOTE' && 'Officer Note Added'}
                    </span>
                    <span className="font-mono text-[#475569] tabular-nums shrink-0">
                      {formatTimestamp(entry.created_at)}
                    </span>
                  </div>
                  {entry.action_type === 'DEPARTMENT_REASSIGNED' && entry.from_value && (
                    <p className="mt-0.5 text-xs text-[#475569]">From: {entry.from_value}</p>
                  )}
                  {entry.note && (
                    <p className="mt-1 text-xs text-[#334155] leading-relaxed">{entry.note}</p>
                  )}
                  <p className="mt-1 text-[11px] text-[#475569]">By {entry.actor}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  );
}
