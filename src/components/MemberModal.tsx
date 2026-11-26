import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { translations } from '../i18n/translations';
import { Language, Member } from '../types/society';

interface MemberModalProps {
  isOpen: boolean;
  editingMember: Member | null;
  defaultMonthlyAmount: number;
  lang: Language;
  onClose: () => void;
  onSave: (
    data: {
      flatNo: string;
      name: string;
      phone: string;
      defaultMaintenance: number;
      active: boolean;
    },
    addAnother: boolean
  ) => void;
}

export const MemberModal: React.FC<MemberModalProps> = ({
  isOpen,
  editingMember,
  defaultMonthlyAmount,
  lang,
  onClose,
  onSave,
}) => {
  const t = translations[lang];
  const [flatNo, setFlatNo] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultMaintenance, setDefaultMaintenance] = useState(
    String(defaultMonthlyAmount)
  );
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingMember) {
      setFlatNo(editingMember.flatNo);
      setName(editingMember.name);
      setPhone(editingMember.phone);
      setDefaultMaintenance(String(editingMember.defaultMaintenance));
      setActive(editingMember.active);
    } else {
      setFlatNo('');
      setName('');
      setPhone('');
      setDefaultMaintenance(String(defaultMonthlyAmount));
      setActive(true);
    }
    setError('');
  }, [isOpen, editingMember, defaultMonthlyAmount]);

  if (!isOpen) return null;

  const submitForm = (addAnother: boolean) => {
    if (!flatNo.trim() || !name.trim()) {
      setError(
        lang === 'mr'
          ? 'कृपया फ्लॅट क्रमांक आणि सदस्याचे नाव भरा.'
          : 'Please enter both flat number and member name.'
      );
      return;
    }
    const amt = Math.max(0, Number(defaultMaintenance) || 0);
    onSave(
      {
        flatNo: flatNo.trim(),
        name: name.trim(),
        phone: phone.trim(),
        defaultMaintenance: amt,
        active,
      },
      addAnother
    );
    if (addAnother) {
      setFlatNo('');
      setName('');
      setPhone('');
      setError('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2
            id="member-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            {editingMember ? t.memberModalEditTitle : t.memberModalAddTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-teal-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitForm(false);
          }}
          className="mt-5 space-y-4"
        >
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.flatNoLabel} *
              </label>
              <input
                type="text"
                value={flatNo}
                onChange={(e) => setFlatNo(e.target.value)}
                placeholder={t.flatNoPlaceholder}
                autoFocus
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {t.monthlyAmountLabel} *
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={defaultMaintenance}
                onChange={(e) => setDefaultMaintenance(e.target.value)}
                className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.memberNameLabel} *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.memberNamePlaceholder}
              className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              {t.phoneLabel}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.phonePlaceholder}
              className="font-mono-num mt-1.5 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>{t.activeMemberLabel}</span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {t.cancel}
            </button>
            {!editingMember && (
              <button
                type="button"
                onClick={() => submitForm(true)}
                className="h-10 rounded-lg border border-teal-700 bg-teal-50 px-4 text-sm font-medium text-teal-800 hover:bg-teal-100 whitespace-nowrap"
              >
                {t.saveAndAddNext}
              </button>
            )}
            <button
              type="submit"
              className="h-10 rounded-lg bg-teal-700 px-5 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              {t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
