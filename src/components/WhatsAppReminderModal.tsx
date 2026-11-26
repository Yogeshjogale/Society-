import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, X } from 'lucide-react';
import { translations } from '../i18n/translations';
import { Language, ReminderTarget } from '../types/society';
import { formatINR } from '../utils/ledgerHelpers';

interface WhatsAppReminderModalProps {
  isOpen: boolean;
  target: ReminderTarget | null;
  societyName: string;
  defaultDueDay: number;
  lang: Language;
  onClose: () => void;
}

function getDefaultDeadlineDate(
  year: number,
  month: number,
  dueDay: number
): string {
  const safeDay = Math.max(1, Math.min(28, dueDay || 10));
  const candidate = new Date(year, month - 1, safeDay);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (candidate >= today) {
    return `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(
      2,
      '0'
    )}`;
  }

  // If the due day for that month has already passed, default to 5 days from today
  const fiveDaysLater = new Date(today);
  fiveDaysLater.setDate(today.getDate() + 5);
  return fiveDaysLater.toISOString().slice(0, 10);
}

function formatReadableDate(isoDate: string, lang: Language): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(lang === 'mr' ? 'mr-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildMessageDraft(
  target: ReminderTarget,
  societyName: string,
  deadlineIso: string,
  lang: Language
): string {
  const readableDeadline = formatReadableDate(deadlineIso, lang) || deadlineIso;
  const totalFormatted = formatINR(target.totalDue);
  const baseFormatted = formatINR(target.baseAmount);
  const penaltyFormatted = formatINR(target.penaltyAmount);

  if (lang === 'mr') {
    const penaltyLine =
      target.penaltyAmount > 0
        ? `\n• मासिक मेंटेनन्स: ${baseFormatted}\n• उशिरा भरणा दंड: ${penaltyFormatted}`
        : '';
    return `नमस्कार ${target.member.name} जी (फ्लॅट क्र. ${target.member.flatNo}),\n\n${societyName} कडून नम्र आठवण: ${target.periodLabel} साठी तुमचा सोसायटी मेंटेनन्स भरणा प्रलंबित आहे.${penaltyLine}\n• एकूण देय रक्कम: ${totalFormatted}\n• भरण्याची अंतिम तारीख: ${readableDeadline}\n\nकृपया वरील अंतिम तारखेपूर्वी मेंटेनन्स भरून सहकार्य करावे. भरणा केल्यास कृपया स्क्रीनशॉट शेअर करावा.\n\nधन्यवाद,\n${societyName}`;
  }

  const penaltyLine =
    target.penaltyAmount > 0
      ? `\n• Maintenance: ${baseFormatted}\n• Late Penalty: ${penaltyFormatted}`
      : '';
  return `Dear ${target.member.name} (Flat ${target.member.flatNo}),\n\nThis is a gentle reminder from ${societyName} that your society maintenance dues for ${target.periodLabel} are currently pending.${penaltyLine}\n• Total Amount Due: ${totalFormatted}\n• Payment Deadline: ${readableDeadline}\n\nKindly clear the pending dues on or before the deadline and share the payment confirmation.\n\nThank you,\n${societyName}`;
}

function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export const WhatsAppReminderModal: React.FC<WhatsAppReminderModalProps> = ({
  isOpen,
  target,
  societyName,
  defaultDueDay,
  lang,
  onClose,
}) => {
  const t = translations[lang];
  const [phone, setPhone] = useState('');
  const [deadline, setDeadline] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !target) return;
    const initialDeadline = getDefaultDeadlineDate(
      target.year,
      target.month,
      defaultDueDay
    );
    setPhone(target.member.phone || '');
    setDeadline(initialDeadline);
    setMessage(
      buildMessageDraft(target, societyName, initialDeadline, lang)
    );
    setCopied(false);
  }, [isOpen, target, societyName, defaultDueDay, lang]);

  const handleDeadlineChange = (nextDeadline: string) => {
    setDeadline(nextDeadline);
    if (target) {
      setMessage(buildMessageDraft(target, societyName, nextDeadline, lang));
    }
  };

  const whatsappHref = useMemo(() => {
    const normalizedPhone = normalizeWhatsAppPhone(phone);
    const encodedText = encodeURIComponent(message);
    if (normalizedPhone) {
      return `https://wa.me/${normalizedPhone}?text=${encodedText}`;
    }
    return `https://wa.me/?text=${encodedText}`;
  }, [phone, message]);

  if (!isOpen || !target) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-reminder-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2
              id="whatsapp-reminder-title"
              className="text-lg font-semibold text-slate-900"
            >
              {t.reminderModalTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              <span className="font-mono-num font-medium text-slate-900">
                {target.member.flatNo}
              </span>{' '}
              · {target.member.name} ·{' '}
              <span className="font-mono-num font-semibold text-red-700">
                {formatINR(target.totalDue)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.reminderDeadlineLabel}
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => handleDeadlineChange(e.target.value)}
                className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.reminderPhoneLabel}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.reminderPhonePlaceholder}
                className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.reminderDraftLabel}
            </label>
            <textarea
              rows={9}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700" />
                  <span>{t.copiedLabel}</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>{t.copyMessageBtn}</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {t.cancel}
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{t.openWhatsAppBtn}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
