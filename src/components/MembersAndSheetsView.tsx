import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  HardDriveUpload,
  Link2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { translations } from '../i18n/translations';
import { DriveFileItem } from '../services/googleDrive';
import { Language, Member, SocietySettings } from '../types/society';
import { formatINR } from '../utils/ledgerHelpers';
import { GoogleSignInButton } from './GoogleSignInButton';

interface MembersAndSheetsViewProps {
  members: Member[];
  settings: SocietySettings;
  lang: Language;
  googleUser: User | null;
  needsAuth: boolean;
  isLoggingIn: boolean;
  isSyncing: boolean;
  syncNotice: { type: 'success' | 'error'; text: string } | null;
  driveFiles: DriveFileItem[];
  onGoogleLogin: () => void;
  onGoogleLogout: () => void;
  onSaveAllToDriveAndSheets: () => void;
  onSaveBackupToDrive: () => void;
  onRefreshDriveFiles: () => void;
  onCreateSpreadsheet: () => void;
  onLinkSpreadsheet: (urlOrId: string) => void;
  onSyncToSheets: () => void;
  onPullFromSheets: () => void;
  onUpdateSettings: (next: Partial<SocietySettings>) => void;
  onOpenAddMember: () => void;
  onEditMember: (member: Member) => void;
  onDeleteMember: (member: Member) => void;
  onExportCsv: () => void;
}

export const MembersAndSheetsView: React.FC<MembersAndSheetsViewProps> = ({
  members,
  settings,
  lang,
  googleUser,
  needsAuth,
  isLoggingIn,
  isSyncing,
  syncNotice,
  driveFiles,
  onGoogleLogin,
  onGoogleLogout,
  onSaveAllToDriveAndSheets,
  onSaveBackupToDrive,
  onRefreshDriveFiles,
  onCreateSpreadsheet,
  onLinkSpreadsheet,
  onSyncToSheets,
  onPullFromSheets,
  onUpdateSettings,
  onOpenAddMember,
  onEditMember,
  onDeleteMember,
  onExportCsv,
}) => {
  const t = translations[lang];
  const [sheetInput, setSheetInput] = useState('');
  const [defaultFeeInput, setDefaultFeeInput] = useState(
    String(settings.defaultMonthlyAmount)
  );
  const [defaultPenaltyInput, setDefaultPenaltyInput] = useState(
    String(settings.defaultPenaltyAmount)
  );
  const [settingsSaved, setSettingsSaved] = useState(false);

  const handleSaveDefaults = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      defaultMonthlyAmount: Math.max(0, Number(defaultFeeInput) || 0),
      defaultPenaltyAmount: Math.max(0, Number(defaultPenaltyInput) || 0),
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Google Sheets & AppSheet Sync Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-5 w-5 text-teal-700" />
              <h2 className="text-lg font-semibold text-slate-900">
                {t.sheetsSectionTitle}
              </h2>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {t.sheetsSectionDesc}
            </p>
          </div>

          <div className="shrink-0">
            {needsAuth || !googleUser ? (
              <GoogleSignInButton
                onClick={onGoogleLogin}
                disabled={isLoggingIn}
              />
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2">
                <div className="text-xs">
                  <div className="text-slate-500">{t.signedInAs}</div>
                  <div className="font-medium text-slate-900">
                    {googleUser.email || googleUser.displayName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onGoogleLogout}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {syncNotice && (
          <div
            className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
              syncNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {syncNotice.text}
          </div>
        )}

        {needsAuth ? (
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            {t.googleSignedOutDesc}
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* Primary One-Click Save to Google Drive + Sheets (AppSheet-Ready) */}
            <div className="flex flex-col gap-4 rounded-lg border border-teal-200 bg-teal-50/60 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {t.driveSectionTitle}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {settings.driveFolderName
                    ? `${settings.driveFolderName}`
                    : `${settings.societyName} - Maintenance Data`}
                  {settings.lastDriveBackupAt && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        {t.lastSyncedLabel}:{' '}
                        {new Date(settings.lastDriveBackupAt).toLocaleString()}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={onSaveAllToDriveAndSheets}
                  disabled={isSyncing}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <HardDriveUpload className="h-4 w-4" />
                  <span>{t.saveAllDriveSheetsBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onSaveBackupToDrive}
                  disabled={isSyncing}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  <span>{t.saveDriveBackupBtn}</span>
                </button>
                {settings.driveFolderUrl && (
                  <a
                    href={settings.driveFolderUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>{t.openDriveFolderBtn}</span>
                  </a>
                )}
              </div>
            </div>

            {settings.spreadsheetId ? (
              <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900">
                    {settings.spreadsheetTitle || 'Society Maintenance Ledger'}
                  </div>
                  <div className="text-xs text-slate-600">
                    <span className="font-mono-num">
                      ID: {settings.spreadsheetId}
                    </span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      {t.lastSyncedLabel}:{' '}
                      {settings.lastSyncedAt
                        ? new Date(settings.lastSyncedAt).toLocaleString()
                        : t.notSyncedYet}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onSyncToSheets}
                    disabled={isSyncing}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                    />
                    <span>{t.syncToSheetsBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onPullFromSheets}
                    disabled={isSyncing}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t.pullFromSheetsBtn}</span>
                  </button>
                  <a
                    href={
                      settings.spreadsheetUrl ||
                      `https://docs.google.com/spreadsheets/d/${settings.spreadsheetId}/edit`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{t.openInSheetsBtn}</span>
                  </a>
                  <a
                    href="https://www.appsheet.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{t.openAppSheetBtn}</span>
                  </a>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="flex flex-col justify-between rounded-lg border border-slate-200 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t.createSheetBtn}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Members, Maintenance_Ledger, Yearly_Summary, Society_Expenses
                  </p>
                </div>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={onCreateSpreadsheet}
                    disabled={isSyncing}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t.createSheetBtn}</span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (sheetInput.trim()) {
                    onLinkSpreadsheet(sheetInput);
                    setSheetInput('');
                  }
                }}
                className="flex flex-col justify-between rounded-lg border border-slate-200 p-4"
              >
                <label className="text-sm font-semibold text-slate-900">
                  {t.linkSheetLabel}
                </label>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={sheetInput}
                    onChange={(e) => setSheetInput(e.target.value)}
                    placeholder={t.linkSheetPlaceholder}
                    className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSyncing || !sheetInput.trim()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>{t.linkSheetBtn}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Drive Folder Files List */}
            {(driveFiles.length > 0 || settings.driveFolderId) && (
              <div className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t.driveFilesListTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={onRefreshDriveFiles}
                    disabled={isSyncing}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`}
                    />
                    <span>{t.refreshDriveFilesBtn}</span>
                  </button>
                </div>

                {driveFiles.length > 0 && (
                  <ul className="mt-3 divide-y divide-slate-200">
                    {driveFiles.map((file) => (
                      <li
                        key={file.id}
                        className="flex items-center justify-between gap-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-900">
                            {file.name}
                          </div>
                          {file.modifiedTime && (
                            <div className="font-mono-num text-slate-500">
                              {new Date(file.modifiedTime).toLocaleString()}
                            </div>
                          )}
                        </div>
                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{lang === 'mr' ? 'उघडा' : 'Open'}</span>
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {/* AppSheet & Google Sheets practical workflow guide */}
        <div className="mt-5 border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {t.appSheetGuideTitle}
          </h3>
          <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600">
            {t.appSheetGuideSteps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      </section>

      {/* Default Fee & Penalty Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">
          {t.defaultSettingsTitle}
        </h2>
        <form
          onSubmit={handleSaveDefaults}
          className="mt-4 flex flex-wrap items-end gap-4"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600">
              {t.defaultMonthlyFeeLabel}
            </label>
            <input
              type="number"
              min="0"
              value={defaultFeeInput}
              onChange={(e) => setDefaultFeeInput(e.target.value)}
              className="font-mono-num mt-1 h-10 w-44 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              {t.defaultLatePenaltyLabel}
            </label>
            <input
              type="number"
              min="0"
              value={defaultPenaltyInput}
              onChange={(e) => setDefaultPenaltyInput(e.target.value)}
              className="font-mono-num mt-1 h-10 w-44 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {settingsSaved
              ? lang === 'mr'
                ? 'सेव्ह झाले'
                : 'Saved'
              : t.save}
          </button>
        </form>
      </section>

      {/* Members Directory */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.membersDirectoryTitle}
            </h2>
            <p className="text-xs text-slate-500">
              {members.length} {t.totalMembers}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {members.length > 0 && (
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportCsvBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddMember}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>{t.addMemberBtn}</span>
            </button>
          </div>
        </div>

        {members.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-600">
            {t.emptyTitle}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">{t.colFlat}</th>
                  <th className="px-4 py-3 whitespace-nowrap">{t.colMember}</th>
                  <th className="px-4 py-3 whitespace-nowrap">
                    {t.phoneLabel}
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.colBase}
                  </th>
                  <th className="px-4 py-3 whitespace-nowrap">{t.colStatus}</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    {t.colActions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="font-mono-num px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {m.flatNo}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {m.name}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-slate-600 whitespace-nowrap">
                      {m.phone || '—'}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-slate-900 whitespace-nowrap">
                      {formatINR(m.defaultMaintenance)}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <span
                        className={`inline-block rounded px-2 py-0.5 font-medium ${
                          m.active
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {m.active
                          ? lang === 'mr'
                            ? 'सक्रिय'
                            : 'Active'
                          : lang === 'mr'
                            ? 'निष्क्रिय'
                            : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEditMember(m)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>{t.edit}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMember(m)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>{t.delete}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
