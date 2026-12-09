import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { submitComplaint } from '../lib/api';

const SAMPLE_DEMO_PHOTOS = [
  {
    label: 'Road Pothole',
    url: '/src/assets/images/sample_road_pothole_1795238442073.jpg',
    fileName: 'road-pothole-demo.jpg',
  },
  {
    label: 'Water Pipe Leak',
    url: '/src/assets/images/sample_water_leak_1795238442339.jpg',
    fileName: 'water-leak-demo.jpg',
  },
  {
    label: 'Fallen Tree',
    url: '/src/assets/images/sample_fallen_tree_1795238441262.jpg',
    fileName: 'fallen-tree-demo.jpg',
  },
];

const LANGUAGE_OPTIONS = [
  'Auto-detect (Recommended)',
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Marathi',
  'Bengali',
  'Kannada',
  'Spanish',
  'Other',
];

const QUICK_TEST_SCENARIOS = [
  {
    label: 'English — Blocked Storm Drain',
    tag: 'Drainage',
    language: 'Auto-detect (Recommended)',
    location: 'Station Road near Metro Pillar 14, Ward 7',
    description:
      'The main roadside storm drain at Station Road is completely choked with plastic waste and silt. Dirty water has started backing up across the footpath and cycling lane after this morning’s rain.',
  },
  {
    label: 'Hindi — Exposed Live Wire',
    tag: 'Multilingual · P1',
    language: 'Auto-detect (Recommended)',
    location: 'Shastri Nagar Main Market, Electric Pole #42',
    description:
      'Shastri Nagar main market ke pole number 42 se bijli ki nangi taar neeche latak rahi hai aur halki chingari nikal rahi hai. Paas mein bacchon ka school hai, turant action lein.',
  },
  {
    label: 'Duplicate Check — Market St Pothole',
    tag: 'Duplicate Radar',
    language: 'Auto-detect (Recommended)',
    location: 'Market Street & 5th Crosswalk, Ward 4',
    description:
      'There is a huge deep pothole filled with rainwater right next to the pedestrian crossing on Market Street near 5th. Scooters are slipping on the broken asphalt edges.',
  },
];

const PROCESSING_STEPS = [
  'Validating report and uploaded visual evidence',
  'Running multilingual & multimodal CivicLens AI classification',
  'Calibrating severity level, risk factors, and department route',
  'Scanning existing tickets with Duplicate Radar & saving ticket',
];

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const EXT_TO_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function resolveFileMimeType(file) {
  if (file.type && ALLOWED_TYPES.includes(file.type.toLowerCase())) {
    return file.type.toLowerCase();
  }
  const ext = file.name?.split('.').pop()?.toLowerCase();
  return ext ? EXT_TO_MIME[ext] || '' : '';
}

export function ReportPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const stepIntervalRef = useRef(null);

  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [languageHint, setLanguageHint] = useState('Auto-detect (Recommended)');
  const [imagePreview, setImagePreview] = useState(null);
  const [imageMimeType, setImageMimeType] = useState(null);
  const [imageName, setImageName] = useState(null);
  const [imageSizeLabel, setImageSizeLabel] = useState(null);

  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingSamplePhoto, setLoadingSamplePhoto] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [lookupId, setLookupId] = useState('');
  const [lookupError, setLookupError] = useState(null);

  useEffect(() => {
    return () => {
      if (stepIntervalRef.current) {
        window.clearInterval(stepIntervalRef.current);
      }
    };
  }, []);

  async function attachSamplePhoto(preset) {
    setValidationError(null);
    setServerError(null);
    setLoadingSamplePhoto(true);
    try {
      const response = await fetch(preset.url);
      if (!response.ok) throw new Error('Unable to load sample photograph.');
      const blob = await response.blob();
      const file = new File([blob], preset.fileName, { type: 'image/jpeg' });
      handleFileSelected(file);
    } catch {
      setValidationError(
        'Could not attach sample photograph. Please upload a photo from your device.'
      );
    } finally {
      setLoadingSamplePhoto(false);
    }
  }

  function handleTicketLookup(e) {
    e.preventDefault();
    const normalized = lookupId.trim().toUpperCase();
    if (!/^CL-\d{4}-\d{4,}$/.test(normalized)) {
      setLookupError('Enter a valid ticket ID such as CL-2026-0002.');
      return;
    }
    setLookupError(null);
    navigate(`/analysis/${normalized}`);
  }

  function handleFileSelected(file) {
    setValidationError(null);
    setServerError(null);

    if (!file) return;

    const resolvedMime = resolveFileMimeType(file);
    if (!resolvedMime) {
      setValidationError('Please upload a JPEG, PNG, or WebP photograph.');
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setValidationError('Photograph must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (!result) {
        setValidationError('Could not read the selected photograph.');
        return;
      }
      setImagePreview(result);
      setImageMimeType(resolvedMime);
      setImageName(file.name);
      const kb = Math.round(file.size / 1024);
      setImageSizeLabel(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    };
    reader.onerror = () => {
      setValidationError('Failed to read the selected image file.');
    };
    reader.readAsDataURL(file);
  }

  function clearImage() {
    setImagePreview(null);
    setImageMimeType(null);
    setImageName(null);
    setImageSizeLabel(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function resetForm() {
    setDescription('');
    setLocation('');
    setLanguageHint('Auto-detect (Recommended)');
    clearImage();
    setValidationError(null);
    setServerError(null);
  }

  function applySample(sample) {
    setDescription(sample.description);
    setLocation(sample.location);
    setLanguageHint(sample.language);
    setValidationError(null);
    setServerError(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setValidationError(null);
    setServerError(null);

    const trimmedDesc = description.trim();
    const trimmedLocation = location.trim();

    if (!trimmedDesc && !imagePreview) {
      setValidationError(
        'Please describe the civic issue, attach a photograph, or provide both before submitting.'
      );
      return;
    }

    if (trimmedDesc.length > 4000) {
      setValidationError('Complaint description must be 4,000 characters or fewer.');
      return;
    }

    setSubmitting(true);
    setActiveStep(0);

    if (stepIntervalRef.current) {
      window.clearInterval(stepIntervalRef.current);
    }
    stepIntervalRef.current = window.setInterval(() => {
      setActiveStep((prev) => (prev < PROCESSING_STEPS.length - 1 ? prev + 1 : prev));
    }, 1100);

    try {
      const created = await submitComplaint({
        description: trimmedDesc,
        location: trimmedLocation,
        languageHint:
          languageHint === 'Auto-detect (Recommended)' ? undefined : languageHint,
        imageBase64: imagePreview,
        imageMimeType,
      });

      if (stepIntervalRef.current) {
        window.clearInterval(stepIntervalRef.current);
        stepIntervalRef.current = null;
      }
      navigate(`/analysis/${created.ticket_id}`, { state: { complaint: created } });
    } catch (err) {
      if (stepIntervalRef.current) {
        window.clearInterval(stepIntervalRef.current);
        stepIntervalRef.current = null;
      }
      setServerError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while analyzing your complaint.'
      );
      setSubmitting(false);
    }
  }

  const hasFormInput = Boolean(description.trim() || location.trim() || imagePreview);
  const charProgress = Math.min(100, Math.round((description.length / 4000) * 100));

  return (
    <div className="cl-page-enter">
      {/* Guided Portal Header */}
      <div className="cl-hero-mesh border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#1D4ED8]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Citizen Complaint Portal</span>
            </span>
            <h1
              className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1324]"
              style={{ textWrap: 'balance' }}
            >
              Report a municipal issue in your own words.
            </h1>
            <p className="mt-3 text-base text-[#475569] leading-relaxed">
              Write naturally in English or any regional language, attach a photograph if
              available, and add a nearby landmark. CivicLens analyzes your submission immediately
              and routes a tracked ticket to the right department.
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Submission Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-8 cl-card border-t-4 border-t-[#1D4ED8] p-5 sm:p-8 space-y-6"
          >
            {/* Description Field */}
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <label
                  htmlFor="complaint-description"
                  className="block text-sm font-semibold text-[#0B1324]"
                >
                  Complaint description
                </label>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    description.length > 4000 ? 'text-[#B91C1C] font-semibold' : 'text-[#475569]'
                  }`}
                >
                  {description.length} / 4000
                </span>
              </div>
              <p id="complaint-description-help" className="mt-1 text-xs text-[#475569]">
                Describe what happened, how long it has been an issue, and any safety risks.
                Optional if you upload a clear photograph.
              </p>
              <textarea
                id="complaint-description"
                name="description"
                rows={5}
                value={description}
                aria-describedby="complaint-description-help"
                aria-invalid={Boolean(validationError)}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                disabled={submitting}
                placeholder="Example: Deep pothole outside City Library bus stop causing cyclists to swerve into traffic..."
                className="mt-2 block w-full rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-sm text-[#0B1324] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 disabled:bg-[#F8FAFC] disabled:text-[#475569] transition-colors"
              />
              <div className="mt-1.5 h-1 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    description.length > 4000 ? 'bg-[#B91C1C]' : 'bg-[#1D4ED8]'
                  }`}
                  style={{ width: `${charProgress}%` }}
                />
              </div>
            </div>

            {/* Location & Language Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
              <div className="sm:col-span-7">
                <label
                  htmlFor="complaint-location"
                  className="block text-sm font-semibold text-[#0B1324]"
                >
                  Location or nearby landmark{' '}
                  <span className="font-normal text-[#475569]">(Optional)</span>
                </label>
                <div className="relative mt-2">
                  <MapPin
                    className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="complaint-location"
                    type="text"
                    maxLength={300}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    disabled={submitting}
                    placeholder="Street name, crossroad, ward, or landmark"
                    className="block w-full rounded-xl border border-[#CBD5E1] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#0B1324] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 disabled:bg-[#F8FAFC] transition-colors"
                  />
                </div>
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="complaint-language"
                  className="block text-sm font-semibold text-[#0B1324]"
                >
                  Language
                </label>
                <select
                  id="complaint-language"
                  value={languageHint}
                  onChange={(e) => setLanguageHint(e.target.value)}
                  disabled={submitting}
                  className="mt-2 block w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0B1324] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 disabled:bg-[#F8FAFC] transition-colors"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Photo Upload Area */}
            <div>
              <label
                htmlFor="complaint-photo"
                className="block text-sm font-semibold text-[#0B1324]"
              >
                Photograph evidence <span className="font-normal text-[#475569]">(Optional)</span>
              </label>
              <p id="complaint-photo-help" className="mt-1 text-xs text-[#475569]">
                Attach a JPEG, PNG, or WebP photo (up to 5 MB). CivicLens inspects visible street
                conditions and combines them with your description.
              </p>

              <input
                ref={fileInputRef}
                id="complaint-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-describedby="complaint-photo-help"
                disabled={submitting}
                onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                className="sr-only"
              />

              {!imagePreview ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!submitting) setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (!submitting) {
                      handleFileSelected(e.dataTransfer.files?.[0] ?? null);
                    }
                  }}
                  className={`mt-2 border-2 border-dashed rounded-xl p-5 sm:p-6 text-center transition-all ${
                    isDragging
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] shadow-inner'
                      : 'border-[#CBD5E1] bg-gradient-to-b from-[#F8FAFC] to-white hover:border-[#93C5FD]'
                  }`}
                >
                  <div className="w-11 h-11 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center mx-auto text-[#1D4ED8]">
                    <Camera className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="mt-2.5 text-sm font-medium text-[#334155]">
                    Drag and drop a street photo here, or browse from your device.
                  </p>
                  <button
                    type="button"
                    disabled={submitting || loadingSamplePhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1324] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-lg shadow-2xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Choose Photograph</span>
                  </button>
                  <div className="mt-4 pt-3.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span className="text-[#475569]">Or test visual AI with a sample photo:</span>
                    {SAMPLE_DEMO_PHOTOS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        disabled={submitting || loadingSamplePhoto}
                        onClick={() => attachSamplePhoto(preset)}
                        className="px-3 py-1.5 font-medium text-[#1D4ED8] bg-white border border-[#BFDBFE] hover:bg-[#EFF6FF] hover:border-[#1D4ED8] rounded-full transition-colors whitespace-nowrap disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-2 border border-[#E2E8F0] rounded-xl overflow-hidden bg-[#F8FAFC]">
                  <div className="relative bg-[#0B1324] flex items-center justify-center max-h-80 overflow-hidden">
                    <img
                      src={imagePreview}
                      alt="Preview of uploaded civic issue photograph"
                      className="max-h-80 w-auto object-contain"
                    />
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-4 bg-white border-t border-[#E2E8F0]">
                    <div className="min-w-0 text-xs text-[#475569] truncate">
                      <span className="font-semibold text-[#0B1324]">{imageName}</span>
                      {imageSizeLabel && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono">{imageSizeLabel}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={clearImage}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Validation & Server Errors */}
            {(validationError || serverError) && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-3 text-sm text-[#991B1B]"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#B91C1C]" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Unable to submit complaint</p>
                  <p className="mt-0.5 text-sm">{validationError || serverError}</p>
                </div>
              </div>
            )}

            {/* Live AI Processing Indicator */}
            {submitting && (
              <div
                aria-live="polite"
                className="p-5 rounded-xl bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFC] border border-[#BFDBFE] space-y-3"
              >
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0B1324]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" aria-hidden="true" />
                  <span>CivicLens Intelligence Engine is analyzing your report…</span>
                </div>
                <ol className="space-y-2 text-xs text-[#475569]">
                  {PROCESSING_STEPS.map((step, idx) => (
                    <li
                      key={step}
                      className={`flex items-center gap-2 ${
                        idx === activeStep
                          ? 'text-[#1D4ED8] font-semibold'
                          : idx < activeStep
                            ? 'text-[#15803D] font-medium'
                            : 'text-[#64748B]'
                      }`}
                    >
                      {idx < activeStep ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : idx === activeStep ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border border-[#CBD5E1] inline-block shrink-0" />
                      )}
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Submit Actions */}
            <div className="pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-[#475569]">
                Generates a unique ticket ID immediately after analysis completes.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {hasFormInput && !submitting && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg cl-btn-primary whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Analyzing Complaint…</span>
                    </>
                  ) : (
                    <>
                      <span>Submit &amp; Analyze Complaint</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Right Side Guidance & Interactive Test Scenarios */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="cl-card p-6">
              <h2 className="font-display text-base font-semibold text-[#0B1324]">
                What happens after you submit
              </h2>
              <ol className="mt-4 space-y-3 text-sm text-[#475569] leading-relaxed">
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    <strong className="text-[#0B1324]">Language &amp; image understanding:</strong>{' '}
                    Interprets your report in its original language alongside any attached photo.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    <strong className="text-[#0B1324]">Priority &amp; routing:</strong> Assigns
                    Critical–Low severity with a plain-English reason and routes to the matching
                    department.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    <strong className="text-[#0B1324]">Duplicate Radar scan:</strong> Similar
                    existing reports are flagged for officer review without deleting your ticket.
                  </span>
                </li>
              </ol>
            </div>

            <div className="cl-card p-6">
              <h2 className="font-display text-base font-semibold text-[#0B1324]">
                Try a sample scenario
              </h2>
              <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                Prefill the form to test English classification, regional-language translation, or
                Duplicate Radar against live stored tickets.
              </p>
              <div className="mt-4 space-y-2.5">
                {QUICK_TEST_SCENARIOS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    disabled={submitting}
                    onClick={() => applySample(sample)}
                    className="w-full text-left px-3.5 py-3 rounded-xl border border-[#E2E8F0] hover:border-[#1D4ED8] hover:bg-[#F8FAFF] transition-all disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#0B1324]">{sample.label}</p>
                      <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[10px] font-mono font-medium text-[#334155] shrink-0">
                        {sample.tag}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#475569] line-clamp-2">
                      {sample.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="cl-card p-6">
              <h2 className="font-display text-base font-semibold text-[#0B1324]">
                Track an existing ticket
              </h2>
              <p className="mt-1 text-xs text-[#475569]">
                Already submitted a complaint? Enter your ticket ID to view its AI analysis and live
                status.
              </p>
              <form onSubmit={handleTicketLookup} noValidate className="mt-3 space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="w-3.5 h-3.5 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      aria-label="Ticket ID"
                      aria-invalid={Boolean(lookupError)}
                      aria-describedby={lookupError ? 'ticket-lookup-error' : undefined}
                      value={lookupId}
                      onChange={(e) => {
                        setLookupId(e.target.value);
                        if (lookupError) setLookupError(null);
                      }}
                      placeholder="CL-2026-0002"
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-8 pr-3 py-2 font-mono text-xs text-[#0B1324] placeholder:text-[#64748B] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1324] hover:bg-[#1E293B] rounded-lg whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                  >
                    <span>Track</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                {lookupError && (
                  <p id="ticket-lookup-error" role="alert" className="text-xs text-[#B91C1C]">
                    {lookupError}
                  </p>
                )}
              </form>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
