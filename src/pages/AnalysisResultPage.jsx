import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Eye,
  Languages,
  MapPin,
  Radar,
  ShieldAlert,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { fetchComplaintById } from '../lib/api';
import {
  formatConfidence,
  formatTimestamp,
  getSeverityStyle,
  getStatusStyle,
} from '../lib/format';

export function AnalysisResultPage() {
  const { ticketId } = useParams();
  const location = useLocation();
  const stateComplaint = location.state?.complaint;

  const [complaint, setComplaint] = useState(
    stateComplaint && stateComplaint.ticket_id === ticketId ? stateComplaint : null
  );
  const [loading, setLoading] = useState(!complaint);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!ticketId) return;
    let active = true;

    const matchesRouteState = stateComplaint && stateComplaint.ticket_id === ticketId;
    if (matchesRouteState) {
      setComplaint(stateComplaint);
      setError(null);
      setLoading(false);
    } else {
      setComplaint(null);
      setError(null);
      setLoading(true);
    }

    fetchComplaintById(ticketId)
      .then((data) => {
        if (active) {
          setComplaint(data);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load analysis report.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [ticketId, stateComplaint]);

  function copyTicketId() {
    if (!complaint?.ticket_id || !navigator.clipboard) return;
    navigator.clipboard.writeText(complaint.ticket_id).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
        <div className="h-6 w-48 bg-[#E2E8F0] rounded animate-pulse" />
        <div className="h-40 w-full cl-card animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 cl-card animate-pulse" />
          <div className="lg:col-span-5 h-72 cl-card animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="cl-card p-8 text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-[#B91C1C] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-[#0B1324]">
            Analysis record not found
          </h1>
          <p className="text-sm text-[#475569]">
            {error || 'The requested civic complaint ticket could not be located.'}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              to="/report"
              className="px-4 py-2 text-sm font-semibold rounded-lg cl-btn-primary"
            >
              Submit a Complaint
            </Link>
            <Link
              to="/dashboard"
              className="px-4 py-2 text-sm font-semibold text-[#0B1324] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg"
            >
              Open Command Center
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sev = getSeverityStyle(complaint.severity);
  const stat = getStatusStyle(complaint.status);
  const riskFactors = Array.isArray(complaint.risk_factors) ? complaint.risk_factors : [];
  const duplicateCandidates = Array.isArray(complaint.duplicate_candidates)
    ? complaint.duplicate_candidates
    : [];
  const confidencePct = Math.round(
    Math.min(1, Math.max(0, Number(complaint.confidence) || 0)) * 100
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-8 cl-page-enter">
      {/* Top Breadcrumb & Confirmation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/report"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0B1324]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Citizen Portal</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/tickets/${complaint.ticket_id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#0B1324] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg whitespace-nowrap"
          >
            <span>Officer Ticket View</span>
          </Link>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg cl-btn-primary whitespace-nowrap"
          >
            <span>Municipal Command Center</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Ticket Header Banner */}
      <section className="cl-card overflow-hidden">
        <div aria-hidden="true" className={`h-1.5 w-full bg-gradient-to-r ${sev.stripe}`} />
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#475569]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] font-semibold text-[#15803D]">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ticket registered &amp; analyzed</span>
            </span>
            <button
              type="button"
              onClick={copyTicketId}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] font-mono font-semibold text-[#0B1324] hover:bg-[#E2E8F0] transition-colors"
              title="Copy ticket ID"
            >
              <span>{complaint.ticket_id}</span>
              {copied ? (
                <Check className="w-3 h-3 text-[#15803D]" aria-hidden="true" />
              ) : (
                <Copy className="w-3 h-3 text-[#475569]" aria-hidden="true" />
              )}
            </button>
            <span className="font-mono tabular-nums">{formatTimestamp(complaint.created_at)}</span>
            <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${stat.badge}`}>
              {complaint.status}
            </span>
          </div>

          <h1
            className="mt-4 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1324]"
            style={{ textWrap: 'balance' }}
          >
            {complaint.complaint_summary}
          </h1>

          {complaint.location && (
            <p className="mt-2.5 inline-flex items-center gap-1.5 text-sm text-[#475569]">
              <MapPin className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <span>{complaint.location}</span>
            </p>
          )}

          {/* Core 4-Column Triage Verdict */}
          <div className="mt-6 pt-6 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`p-4 rounded-xl border ${sev.surface} ${sev.border}`}>
              <p className="text-xs font-medium text-[#475569]">Assigned Severity</p>
              <p className={`mt-1 text-lg font-bold ${sev.text}`}>
                {complaint.severity}{' '}
                <span className="font-mono text-xs font-semibold">({sev.priorityRank})</span>
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-xs font-medium text-[#475569]">Issue Category</p>
              <p className="mt-1 text-lg font-semibold text-[#0B1324]">{complaint.category}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-xs font-medium text-[#475569]">Routed Department</p>
              <p className="mt-1 text-base font-semibold text-[#0B1324]">{complaint.department}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="text-xs font-medium text-[#475569]">AI Confidence &amp; Language</p>
              <p className="mt-1 text-base font-semibold text-[#0B1324] font-mono tabular-nums">
                {formatConfidence(complaint.confidence)}{' '}
                <span className="font-sans text-xs font-medium text-[#475569]">
                  · {complaint.detected_language}
                </span>
              </p>
              <div className="mt-2 h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] rounded-full"
                  style={{ width: `${confidencePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column Intelligence Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Explainable Priority Intelligence */}
          <section className="cl-card p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
              <ShieldAlert className={`w-4 h-4 ${sev.text}`} aria-hidden="true" />
              <h2>Explainable Priority Intelligence</h2>
            </div>

            <div className={`mt-4 p-4 rounded-xl border ${sev.surface} ${sev.border}`}>
              <p className={`text-xs font-semibold ${sev.text}`}>
                Why this ticket is rated {complaint.severity}
              </p>
              <p className="mt-1 text-sm text-[#0B1324] leading-relaxed">
                {complaint.severity_reason}
              </p>
            </div>

            {riskFactors.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-[#475569]">Identified Risk Factors</p>
                <ul className="mt-2.5 space-y-2 text-sm text-[#334155]">
                  {riskFactors.map((factor, idx) => (
                    <li
                      key={`${idx}-${factor}`}
                      className="flex items-start gap-2.5 px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      <span className="text-[#1D4ED8] font-bold select-none" aria-hidden="true">
                        •
                      </span>
                      <span>{factor}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {complaint.uncertainty_note && (
              <div className="mt-5 pt-4 border-t border-[#E2E8F0]">
                <p className="text-xs font-semibold text-[#A16207]">Confidence &amp; Uncertainty Note</p>
                <p className="mt-1 text-sm text-[#475569] leading-relaxed">
                  {complaint.uncertainty_note}
                </p>
              </div>
            )}
          </section>

          {/* Recommended Civic Action */}
          <section className="cl-card p-6 bg-gradient-to-br from-[#EFF6FF]/60 to-white border-[#BFDBFE]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
                <Building2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                <h2>Recommended Civic Action</h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#BFDBFE] text-xs font-medium text-[#1D4ED8]">
                Advisory only · Pending dispatch
              </span>
            </div>

            <p className="mt-3 text-base font-medium text-[#0B1324] leading-relaxed">
              {complaint.recommended_action}
            </p>
            <p className="mt-2 text-xs text-[#475569]">
              Assigned department: <span className="font-semibold text-[#0B1324]">{complaint.department}</span>.
              Municipal officers can verify, update status, or reassign departments from the Command
              Center.
            </p>
          </section>

          {/* Preserved Original Citizen Voice */}
          <section className="cl-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
                <Languages className="w-4 h-4 text-[#475569]" aria-hidden="true" />
                <h2>Original Citizen Complaint</h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-xs font-medium text-[#334155]">
                Detected: {complaint.detected_language}
              </span>
            </div>
            <p className="mt-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
              {complaint.original_description}
            </p>
          </section>
        </div>

        {/* Right Column: Duplicate Radar + Visual Evidence */}
        <div className="lg:col-span-5 space-y-6">
          {/* Duplicate Radar */}
          <section className="cl-card p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
              <Radar className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <h2>Duplicate Radar</h2>
            </div>

            {duplicateCandidates.length > 0 ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-[#C2410C] font-medium p-3 rounded-lg bg-[#FFF7ED] border border-[#FED7AA]">
                  {duplicateCandidates.length} potentially related existing ticket
                  {duplicateCandidates.length > 1 ? 's' : ''} detected for officer review.
                  CivicLens never auto-deletes or auto-merges citizen reports.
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
                        <span className="font-mono text-xs font-semibold text-[#334155] tabular-nums">
                          {Math.round(dup.similarity_score * 100)}% match
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#334155] leading-relaxed">{dup.reason}</p>
                      {dup.summary && (
                        <p className="mt-1 text-xs text-[#475569] line-clamp-2">
                          Existing summary: {dup.summary}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#475569] leading-relaxed">
                No overlapping open or recent tickets were matched against this report’s category,
                description, and location.
              </p>
            )}
          </section>

          {/* Visual Intelligence Section */}
          <section className="cl-card p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
              <Eye className="w-4 h-4 text-[#475569]" aria-hidden="true" />
              <h2>Visual Complaint Intelligence</h2>
            </div>

            {complaint.image_url ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#0B1324]">
                  <SafeImage
                    src={complaint.image_url}
                    alt={`Uploaded evidence for ticket ${complaint.ticket_id}`}
                    className="w-full max-h-72 object-cover"
                    fallbackTitle="Submitted complaint photograph"
                  />
                </div>
                {complaint.visual_observations && (
                  <div>
                    <p className="text-xs font-semibold text-[#475569]">
                      Observed Visual Evidence
                    </p>
                    <p className="mt-1 text-sm text-[#334155] leading-relaxed">
                      {complaint.visual_observations}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-[#475569]">
                No photograph was attached to this submission. Analysis was performed from the
                citizen text and location details.
              </p>
            )}
          </section>

          {/* Next Action Card */}
          <section className="cl-card p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1324]">
              <ClipboardList className="w-4 h-4 text-[#475569]" aria-hidden="true" />
              <h2>Track or Manage Ticket</h2>
            </div>
            <p className="mt-2 text-xs text-[#475569] leading-relaxed">
              Save ticket ID{' '}
              <span className="font-mono font-semibold text-[#0B1324]">{complaint.ticket_id}</span>{' '}
              for status tracking, or open the officer ticket view to update dispatch progress.
            </p>
            <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
              <Link
                to={`/tickets/${complaint.ticket_id}`}
                className="flex-1 text-center px-4 py-2.5 text-xs font-semibold rounded-lg cl-btn-primary whitespace-nowrap"
              >
                Open Ticket Details
              </Link>
              <Link
                to="/report"
                className="flex-1 text-center px-4 py-2.5 text-xs font-semibold text-[#0B1324] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg whitespace-nowrap"
              >
                Submit Another
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
