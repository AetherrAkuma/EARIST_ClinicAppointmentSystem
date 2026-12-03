import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../common/Modal';
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertCircle,
  Search,
  MapPin,
  Clock,
  UserCheck
} from 'lucide-react';

export const QrCheckInModal = ({ isOpen, onClose, token, onCheckedIn }) => {
  const [referenceInput, setReferenceInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null); // { success, message, appointment }
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scannerSupported, setScannerSupported] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const inputRef = useRef(null);
  const lastScanRef = useRef({ code: '', time: 0 });

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    setScannerSupported(typeof window !== 'undefined' && 'BarcodeDetector' in window);
    if (isOpen) {
      setResult(null);
      setCameraError('');
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      stopCamera();
      setReferenceInput('');
    }
    return () => stopCamera();
  }, [isOpen]);

  const submitCheckIn = async (rawCode) => {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code) return;

    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch(`/api/appointments/${encodeURIComponent(code)}/check-in`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || `Check-in failed for ${code}.`);
      }
      setResult({
        success: true,
        message: data.message,
        appointment: data.appointment
      });
      setReferenceInput('');
      if (onCheckedIn) onCheckedIn(data.appointment);
    } catch (err) {
      setResult({
        success: false,
        message: err.message
      });
    } finally {
      setSubmitting(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Use a USB QR scanner or type the code below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        if (!('BarcodeDetector' in window)) {
          setCameraError('Live QR auto-detection is only supported in Chrome/Edge. You can still type or scan with a USB scanner below.');
          return;
        }

        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const scanFrame = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const barcodes = await detector.detect(videoRef.current);
              if (barcodes.length > 0) {
                const detected = (barcodes[0].rawValue || '').trim().toUpperCase();
                const now = Date.now();
                if (
                  detected &&
                  (detected !== lastScanRef.current.code || now - lastScanRef.current.time > 2500)
                ) {
                  lastScanRef.current = { code: detected, time: now };
                  setReferenceInput(detected);
                  submitCheckIn(detected);
                }
              }
            }
          } catch (e) {
            // Ignore transient frame decode errors
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };
        rafRef.current = requestAnimationFrame(scanFrame);
      }, 50);
    } catch (err) {
      setCameraError('Unable to access camera. Check browser permissions or use manual/USB scanner input.');
      stopCamera();
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    submitCheckIn(referenceInput);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title="Triage Desk QR Check-In"
      subtitle="Scan a patient's Ticket QR Code or enter their Reference Code to mark Arrived"
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        {/* Camera Scanner Section */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Camera className="w-4 h-4 text-earist-crimson" />
              <span>Camera QR Scanner</span>
              {!scannerSupported && (
                <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                  Manual / USB Ready
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                cameraActive
                  ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                  : 'bg-earist-crimson text-white hover:bg-earist-dark'
              }`}
            >
              {cameraActive ? (
                <>
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Stop Camera</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  <span>Start Camera</span>
                </>
              )}
            </button>
          </div>

          {cameraActive && (
            <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-video border border-slate-300">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-40 h-40 border-2 border-amber-400/90 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]" />
              </div>
              <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold">
                Align EARIST Ticket QR inside the frame
              </span>
            </div>
          )}

          {cameraError && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-medium">
              {cameraError}
            </p>
          )}
        </div>

        {/* Manual / USB Barcode Scanner Input */}
        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
            Reference Code (USB Scanner or Manual Entry)
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <QrCode className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={referenceInput}
                onChange={(e) => setReferenceInput(e.target.value.toUpperCase())}
                placeholder="e.g. EAR-LYKB-F8Y"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-earist-crimson/20 focus:border-earist-crimson"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || !referenceInput.trim()}
              className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              <UserCheck className="w-4 h-4" />
              <span>{submitting ? 'Checking In...' : 'Check In'}</span>
            </button>
          </div>
        </form>

        {/* Check-In Result Banner */}
        {result && (
          <div
            className={`p-4 rounded-2xl border text-xs sm:text-sm space-y-2 ${
              result.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-start gap-2.5 font-bold">
              {result.success ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>{result.message}</span>
            </div>

            {result.success && result.appointment && (
              <div className="bg-white/80 rounded-xl p-3 border border-emerald-200/80 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Patient</span>
                  <span className="font-bold text-slate-900">{result.appointment.patient_name}</span>
                  <span className="block font-mono text-[11px] text-slate-500">{result.appointment.id_number}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-bold uppercase">Slot & Station</span>
                  <span className="font-bold text-slate-900 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-600" />
                    {result.appointment.time_slot}
                  </span>
                  <span className="text-slate-600 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-earist-crimson" />
                    {result.appointment.room_number || 'Main Clinic Rm 101'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
