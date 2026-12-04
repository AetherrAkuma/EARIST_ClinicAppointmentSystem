import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { QRScannerModal } from '../components/common/QRScannerModal';
import {
  CalendarCheck,
  Stethoscope,
  ShieldAlert,
  Clock,
  HeartPulse,
  HeartHandshake,
  CheckCircle2,
  MapPin,
  ArrowRight,
  PhoneCall,
  Award,
  Activity,
  Search,
  ExternalLink,
  AlertCircle,
  Sparkles,
  Calendar,
  Building2,
  UserCheck,
  QrCode
} from 'lucide-react';

export const LandingPage = ({ onNavigate, onOpenBooking, onOpenTrack }) => {
  const [activeWidgetTab, setActiveWidgetTab] = useState('tracker'); // 'tracker' | 'stations'
  const [quickCode, setQuickCode] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [trackResult, setTrackResult] = useState(null);
  const [trackError, setTrackError] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  const handleQuickSearch = async (targetCode) => {
    const code = (targetCode !== undefined ? targetCode : quickCode).trim();
    if (!code) return;

    setIsSearching(true);
    setTrackError('');
    setTrackResult(null);

    try {
      const res = await fetch(`/api/appointments/track/${encodeURIComponent(code)}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'No appointment found for this reference code.');
      }
      setTrackResult(data.appointment);
    } catch (err) {
      setTrackError(err.message || 'Unable to find appointment.');
    } finally {
      setIsSearching(false);
    }
  };
  const services = [
    {
      icon: Stethoscope,
      title: 'General Health & Medical Triage',
      desc: 'Outpatient checkups, diagnostics, initial medical triage, and campus health clearances for students & personnel.',
      badge: 'Daily Consultation'
    },
    {
      icon: Activity,
      title: 'Dental Health & Oral Care',
      desc: 'Routine dental checkups, cleaning, oral examinations, tooth extraction, and dental health certifications.',
      badge: 'Dr. Alice Johnson'
    },
    {
      icon: Award,
      title: 'OJT & Athletic Clearances',
      desc: 'Medical physical examinations, lab assessment verification, and certified campus fitness clearances.',
      badge: 'Fast-Track Verification'
    },
    {
      icon: HeartHandshake,
      title: 'Student Wellness & First Aid',
      desc: 'Emergency response, vital signs & BP monitoring, first-aid interventions, and prescription issuance.',
      badge: 'Campus Care'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section */}
      <section className="relative pt-6 pb-8 sm:pt-16 sm:pb-24 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 items-center">
            {/* Left Column: Heading and CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="lg:col-span-7 space-y-4 sm:space-y-6"
            >
              <h1 className="text-2xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.2] sm:leading-[1.15]">
                Modern, Fast & Accessible <br className="hidden sm:inline" />
                <span className="text-earist-crimson">Campus Healthcare</span>
              </h1>

              <p className="text-sm sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Serving the student body, faculty, and academic personnel of the{' '}
                <strong className="text-slate-900 font-semibold">
                  Eulogio "Amang" Rodriguez Institute of Science and Technology
                </strong>{' '}
                in Nagtahan, Sampaloc, Manila. Book medical and dental visits online directly without sign up or waiting in long clinic lines.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3.5 pt-1 sm:pt-2">
                <button
                  onClick={onOpenBooking}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-xl text-xs sm:text-sm font-bold text-white earist-gradient hover:brightness-105 transition-colors shadow-xs cursor-pointer"
                >
                  <CalendarCheck className="w-4 h-4 sm:w-5 sm:h-5 text-earist-gold" />
                  <span>Book Appointment Directly</span>
                  <span className="text-[10px] sm:text-xs bg-amber-400 text-amber-950 px-2 py-0.5 rounded-full font-bold ml-0.5">
                    No Sign-Up
                  </span>
                </button>
                <button
                  onClick={onOpenTrack}
                  className="w-full sm:w-auto px-4 py-2.5 sm:px-6 sm:py-3.5 rounded-xl text-xs sm:text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 shadow-xs hover:border-slate-400 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Track Ticket & Clearance Slip</span>
                  <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
                </button>
              </div>

              {/* Highlights bar */}
              <div className="grid grid-cols-3 gap-3 sm:gap-6 pt-4 sm:pt-6 border-t border-slate-200">
                <div>
                  <p className="text-lg sm:text-3xl font-extrabold text-earist-crimson">100% Free</p>
                  <p className="text-[11px] sm:text-sm text-slate-600 font-medium mt-0.5">For EARIST Students</p>
                </div>
                <div>
                  <p className="text-lg sm:text-3xl font-extrabold text-slate-900">15 Mins</p>
                  <p className="text-[11px] sm:text-sm text-slate-600 font-medium mt-0.5">Average Triage Time</p>
                </div>
                <div>
                  <p className="text-lg sm:text-3xl font-extrabold text-amber-700">Digital</p>
                  <p className="text-[11px] sm:text-sm text-slate-600 font-medium mt-0.5">Prescriptions & Slips</p>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Institutional Clinic Desk & Instant Slip Tracker */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="lg:col-span-5"
            >
              <div className="bg-white rounded-2xl border border-[#800020]/20 shadow-lg shadow-slate-200/50 overflow-hidden">
                {/* Desk Header */}
                <div className="p-3.5 sm:p-5 sm:pb-4 border-b border-[#9e1b32] bg-[#800020] text-white flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-white text-sm sm:text-base flex items-center gap-1.5 sm:gap-2 truncate">
                      <Building2 className="w-4 h-4 text-earist-gold shrink-0" />
                      <span className="truncate">EARIST Health Services Directorate</span>
                    </h3>
                    <p className="text-[11px] text-amber-100/90 flex items-center gap-1 mt-0.5 font-medium truncate">
                      <MapPin className="w-3.5 h-3.5 text-earist-gold shrink-0" />
                      <span className="truncate">Manila Campus • Ground Flr, Main Admin Wing</span>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-100 border border-emerald-400/30 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Open Today
                  </span>
                </div>

                {/* Segmented Control Tabs */}
                <div className="p-1 bg-slate-100 rounded-xl flex gap-1 mx-3.5 sm:mx-5 mt-3 sm:mt-4">
                  <button
                    type="button"
                    onClick={() => setActiveWidgetTab('tracker')}
                    className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${activeWidgetTab === 'tracker'
                      ? 'bg-[#800020] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#800020]'
                      }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    Track Slip & Status
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveWidgetTab('stations')}
                    className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${activeWidgetTab === 'stations'
                      ? 'bg-[#800020] text-white shadow-xs'
                      : 'text-slate-600 hover:text-[#800020]'
                      }`}
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    Duty Doctors & Rooms
                  </button>
                </div>

                {/* Tab 1: Instant Slip Tracker */}
                {activeWidgetTab === 'tracker' && (
                  <div className="p-3.5 sm:p-5 space-y-3 sm:space-y-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleQuickSearch();
                      }}
                      className="space-y-1.5"
                    >
                      <label className="block text-xs font-bold text-slate-700">
                        Reference Code or School ID Number
                      </label>
                      <div className="relative flex items-center">
                        <div className="absolute left-3.5 pointer-events-none text-slate-400">
                          <Search className="w-4 h-4" />
                        </div>
                        <input
                          type="text"
                          value={quickCode}
                          onChange={(e) => setQuickCode(e.target.value)}
                          placeholder="e.g. EAR-2026-A109 or 234-0000M"
                          autoComplete="off"
                          spellCheck="false"
                          className="w-full pl-10 pr-28 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-earist-crimson/20 focus:border-[#800020] text-xs font-medium bg-slate-50/50 focus:bg-white transition-colors"
                        />
                        <div className="absolute right-1.5 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setIsScannerOpen(true)}
                            title="Scan Ticket QR Code"
                            aria-label="Scan Ticket QR Code"
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-[#800020] border border-red-200 transition-colors cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="submit"
                            disabled={isSearching || !quickCode.trim()}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs ${quickCode.trim()
                              ? 'bg-[#800020] hover:bg-[#660019] text-white cursor-pointer'
                              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                              }`}
                          >
                            {isSearching ? '...' : 'Track'}
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Enter the reference code from your appointment ticket or registered student/faculty ID.
                      </p>
                    </form>

                    {/* Result Preview Box */}
                    {trackResult && (
                      <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/90 text-xs space-y-3 animate-in fade-in duration-150">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-extrabold text-slate-900 text-sm block">
                              {trackResult.patient_name}
                            </span>
                            <span className="text-[11px] text-slate-600 font-medium">
                              {trackResult.patient_type?.toUpperCase()} • {trackResult.id_number}
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide shrink-0 ${trackResult.status === 'Completed'
                              ? 'bg-purple-100 text-purple-900 border border-purple-200'
                              : trackResult.status === 'OnGoing'
                                ? 'bg-amber-100 text-amber-950 border border-amber-300'
                                : 'bg-emerald-100 text-emerald-950 border border-emerald-300'
                              }`}
                          >
                            {trackResult.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-white/90 border border-amber-200/60">
                          <div>
                            <span className="text-slate-400 block text-[10px] font-semibold uppercase">Station / Room</span>
                            <span className="font-bold text-slate-800">{trackResult.room_number || 'Main Clinic Rm 101'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] font-semibold uppercase">Schedule</span>
                            <span className="font-bold text-slate-800">{trackResult.time_slot}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => onOpenTrack(trackResult.reference_code)}
                            className="flex-1 py-2 px-3 rounded-xl bg-[#800020] hover:bg-[#660019] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                          >
                            <span>Open Full Printable Slip</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTrackResult(null);
                              setQuickCode('');
                            }}
                            className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-300 transition-colors cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Error Notice */}
                    {trackError && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                          <span className="font-medium">{trackError}</span>
                        </div>
                        <button
                          type="button"
                          onClick={onOpenBooking}
                          className="text-xs font-bold text-[#800020] hover:underline shrink-0 cursor-pointer"
                        >
                          Book Slot
                        </button>
                      </div>
                    )}

                    {/* Clean Helper & One-Click Test Code Box */}
                    {!trackResult && !trackError && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 space-y-2">
                        <div className="flex items-center gap-2 font-bold text-slate-800">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Real-Time Appointment Tracking</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          Check your current consultation queue number, assigned doctor, and download your verified clinic slip.
                        </p>
                        <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span>Quick test:</span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickCode('EAR-2026-A109');
                              handleQuickSearch('EAR-2026-A109');
                            }}
                            className="font-mono font-bold text-earist-crimson hover:bg-red-50 px-2 py-0.5 rounded border border-slate-200 bg-white transition-colors cursor-pointer"
                          >
                            EAR-2026-A109
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setQuickCode('234-0000M');
                              handleQuickSearch('234-0000M');
                            }}
                            className="font-mono font-bold text-earist-crimson hover:bg-red-50 px-2 py-0.5 rounded border border-slate-200 bg-white transition-colors cursor-pointer"
                          >
                            234-0000M
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 2: Duty Doctors & Rooms */}
                {activeWidgetTab === 'stations' && (
                  <div className="p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-red-50 text-earist-crimson flex items-center justify-center shrink-0 border border-red-100">
                        <Stethoscope className="w-5 h-5 text-[#800020]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-900">Main Clinic Rm 101</h4>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            On Duty Today
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-800 mt-0.5">
                          Dr. Roberto Williams, MD
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>08:00 AM – 05:00 PM • General Medicine & Campus Triage</span>
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0 border border-amber-100">
                        <Activity className="w-5 h-5 text-amber-700" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-900">Dental Wing Rm 102</h4>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            On Duty Today
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-800 mt-0.5">
                          Dr. Alice Johnson, DMD
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>08:30 AM – 04:00 PM • Dental Health & Oral Hygiene</span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onOpenBooking}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#800020] hover:bg-[#660019] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-xs mt-2 cursor-pointer"
                    >
                      <CalendarCheck className="w-4 h-4 text-amber-300" />
                      <span>Book Consultation with Duty Doctor</span>
                    </button>
                  </div>
                )}

                {/* Desk Card Footer: Emergency */}
                <div className="px-3.5 sm:px-5 py-2.5 sm:py-3 bg-[#800020]/[0.04] border-t border-[#800020]/10 flex flex-wrap items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-2 text-slate-600 font-medium text-[11px]">
                    <PhoneCall className="w-3.5 h-3.5 text-[#800020] shrink-0" />
                    <span>Emergency Hotline: <strong>(02) 8716-6273 / Ext. 104</strong></span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Mon–Fri 8AM–5PM
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="py-8 sm:py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-12">
            <h2 className="text-xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Clinical & Healthcare Services
            </h2>
            <p className="text-xs sm:text-base text-slate-600 mt-1.5 sm:mt-2 font-medium">
              Equipped with licensed medical professionals and certified campus health officers.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {services.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="p-4 sm:p-7 rounded-2xl bg-white border border-slate-200/90 shadow-[0_8px_24px_-12px_rgba(128,0,32,0.16)] hover:border-[#800020]/25 hover:shadow-[0_14px_30px_-10px_rgba(128,0,32,0.25)] transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3 sm:space-y-4">
                    <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-red-50 text-earist-crimson flex items-center justify-center border border-red-100">
                      <Icon className="w-4 h-4 sm:w-6 sm:h-6" />
                    </div>
                    <div>
                      <span className="text-[10px] sm:text-xs font-bold tracking-wider uppercase text-earist-crimson bg-red-50 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md border border-red-200/60">
                        {item.badge}
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base mt-2 sm:mt-2.5">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 sm:mt-2 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>

                  <div className="pt-3 mt-4 sm:pt-4 sm:mt-6 border-t border-slate-100 flex items-center text-xs font-semibold text-earist-crimson">
                    <span>Available On Campus</span>
                    <CheckCircle2 className="w-4 h-4 ml-1.5 text-emerald-600" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      {/* QR Scanner Modal for Quick Tracker */}
      <QRScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={(scannedCode) => {
          setQuickCode(scannedCode);
          handleQuickSearch(scannedCode);
        }}
      />
    </div>
  );
};
