import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  PlusCircle,
  RefreshCw,
  Unlink,
  X,
} from 'lucide-react';
import { APPS_SCRIPT_CODE } from '../data/youthOptions';
import { googleSignIn, logout } from '../services/googleAuth';
import {
  createNewDatabaseSpreadsheet,
  extractSpreadsheetId,
  fetchSpreadsheetInfo,
  readRecordsFromSheet,
  SpreadsheetInfo,
} from '../services/googleSheetsService';
import { YouthRecord } from '../types/youth';
import {
  buildShareableYouthFormUrl,
  copyToClipboard,
} from '../utils/youthHelpers';
import { GoogleSignInButton } from './GoogleSignInButton';

interface SheetSyncModalProps {
  isOpen: boolean;
  currentUser: User | null;
  accessToken: string | null;
  spreadsheetId: string;
  sheetTitle: string;
  webhookUrl: string;
  onSaveSpreadsheetConfig: (id: string, sheetTitle: string) => void;
  onSaveWebhook: (url: string) => void;
  onRecordsImportedFromSheet: (records: YouthRecord[]) => void;
  onClose: () => void;
}

export const SheetSyncModal: React.FC<SheetSyncModalProps> = ({
  isOpen,
  currentUser,
  accessToken,
  spreadsheetId,
  sheetTitle,
  webhookUrl,
  onSaveSpreadsheetConfig,
  onSaveWebhook,
  onRecordsImportedFromSheet,
  onClose,
}) => {
  const [sheetInput, setSheetInput] = useState(spreadsheetId);
  const [activeSheetTab, setActiveSheetTab] = useState(sheetTitle || 'Youth Database');
  const [webhookInput, setWebhookInput] = useState(webhookUrl);
  const [sheetInfo, setSheetInfo] = useState<SpreadsheetInfo | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);
  const [isFetchingRows, setIsFetchingRows] = useState(false);

  const [feedback, setFeedback] = useState<{
    text: string;
    tone: 'error' | 'success' | 'neutral';
  } | null>(null);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'direct' | 'webhook'>('direct');

  useEffect(() => {
    if (isOpen) {
      setSheetInput(spreadsheetId);
      setActiveSheetTab(sheetTitle || 'Youth Database');
      setWebhookInput(webhookUrl);
      setFeedback(null);
      setScriptCopied(false);

      if (spreadsheetId && accessToken) {
        fetchSpreadsheetInfo(spreadsheetId, accessToken)
          .then((info) => setSheetInfo(info))
          .catch(() => setSheetInfo(null));
      }
    }
  }, [isOpen, spreadsheetId, sheetTitle, webhookUrl, accessToken]);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setFeedback(null);
    try {
      const res = await googleSignIn();
      if (res?.accessToken) {
        setFeedback({
          text: `Signed in as ${res.user.email}. Google Sheets access granted!`,
          tone: 'success',
        });
        if (sheetInput) {
          const id = extractSpreadsheetId(sheetInput);
          if (id) {
            const info = await fetchSpreadsheetInfo(id, res.accessToken);
            setSheetInfo(info);
            const targetTab = info.sheets.includes('Youth Database')
              ? 'Youth Database'
              : info.sheets[0] || 'Sheet1';
            setActiveSheetTab(targetTab);
            onSaveSpreadsheetConfig(id, targetTab);
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({
        text: `Sign-in failed: ${msg}`,
        tone: 'error',
      });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setSheetInfo(null);
    setFeedback({
      text: 'Signed out of Google account.',
      tone: 'neutral',
    });
  };

  const handleConnectSheet = async () => {
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setFeedback({
        text: 'Please paste a valid Google Sheets URL (e.g. https://docs.google.com/spreadsheets/d/...) or spreadsheet ID.',
        tone: 'error',
      });
      return;
    }

    if (!accessToken) {
      setFeedback({
        text: 'Please sign in with Google first so we can verify and save to your spreadsheet.',
        tone: 'error',
      });
      return;
    }

    setIsLoading(true);
    setFeedback(null);
    try {
      const info = await fetchSpreadsheetInfo(id, accessToken);
      setSheetInfo(info);
      const chosenTab = info.sheets.includes(activeSheetTab)
        ? activeSheetTab
        : info.sheets.includes('Youth Database')
          ? 'Youth Database'
          : info.sheets[0] || 'Sheet1';
      setActiveSheetTab(chosenTab);
      onSaveSpreadsheetConfig(id, chosenTab);
      setFeedback({
        text: `Connected to "${info.title}" (${chosenTab}). Submissions will save directly online!`,
        tone: 'success',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({
        text: msg,
        tone: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnectSheet = () => {
    setSheetInput('');
    setSheetInfo(null);
    onSaveSpreadsheetConfig('', '');
    setFeedback({
      text: 'Disconnected Google Sheet. Forms will not sync until reconnected.',
      tone: 'neutral',
    });
  };

  const handleCreateNewSheet = async () => {
    if (!accessToken) {
      setFeedback({
        text: 'Please sign in with Google first to create a spreadsheet in your Google Drive.',
        tone: 'error',
      });
      return;
    }

    setIsCreatingSheet(true);
    setFeedback(null);
    try {
      const newSheet = await createNewDatabaseSpreadsheet(accessToken);
      setSheetInfo(newSheet);
      setSheetInput(newSheet.id);
      setActiveSheetTab('Youth Database');
      onSaveSpreadsheetConfig(newSheet.id, 'Youth Database');
      setFeedback({
        text: `Created new spreadsheet "${newSheet.title}" in your Google Drive with 30 columns ready!`,
        tone: 'success',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({
        text: `Error creating spreadsheet: ${msg}`,
        tone: 'error',
      });
    } finally {
      setIsCreatingSheet(false);
    }
  };

  const handleFetchOnlineRows = async () => {
    const id = spreadsheetId || extractSpreadsheetId(sheetInput);
    if (!id || !accessToken) {
      setFeedback({
        text: 'Connect a spreadsheet and sign in with Google to fetch online rows.',
        tone: 'error',
      });
      return;
    }

    setIsFetchingRows(true);
    setFeedback(null);
    try {
      const records = await readRecordsFromSheet(id, activeSheetTab, accessToken);
      onRecordsImportedFromSheet(records);
      setFeedback({
        text: `Synced ${records.length} youth member records directly from "${activeSheetTab}" in Google Sheets!`,
        tone: 'success',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setFeedback({
        text: `Failed to fetch rows: ${msg}`,
        tone: 'error',
      });
    } finally {
      setIsFetchingRows(false);
    }
  };

  const handleSaveWebhook = () => {
    const trimmed = webhookInput.trim();
    if (!trimmed || !trimmed.startsWith('https://script.google.com/')) {
      setFeedback({
        text: 'Please enter a valid Google Apps Script Web App URL starting with https://script.google.com/',
        tone: 'error',
      });
      return;
    }
    onSaveWebhook(trimmed);
    setFeedback({
      text: 'Connected via Apps Script Webhook. Submissions will post to your script.',
      tone: 'success',
    });
  };

  const handleDisconnectWebhook = () => {
    setWebhookInput('');
    onSaveWebhook('');
    setFeedback({
      text: 'Disconnected Apps Script webhook.',
      tone: 'neutral',
    });
  };

  const shareableFormUrl = buildShareableYouthFormUrl({
    webhookUrl: webhookUrl || undefined,
  });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-sync-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 my-auto">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
              Online Database Integration
            </span>
            <h2 id="sheet-sync-title" className="text-xl font-bold text-slate-900 mt-0.5">
              Google Sheet Direct Sync
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Ensure all registration data writes directly online into your 30-column Church Teens &amp; Youth spreadsheet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sync Mode Navigation Tabs */}
        <div className="flex border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('direct')}
            className={`py-2 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'direct'
                ? 'border-indigo-700 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Google Sheets Direct API (Recommended)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('webhook')}
            className={`py-2 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'webhook'
                ? 'border-indigo-700 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Apps Script Webhook
          </button>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`rounded-lg px-3.5 py-2.5 text-xs font-medium border ${
              feedback.tone === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : feedback.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* DIRECT GOOGLE SHEETS API TAB */}
        {activeTab === 'direct' && (
          <div className="space-y-5">
            {/* Google Authentication Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Google Account Authorization
                </span>
                {currentUser ? (
                  <div className="mt-0.5">
                    <p className="text-sm font-semibold text-slate-900">{currentUser.displayName || 'Authorized User'}</p>
                    <p className="text-xs text-slate-500 font-mono">{currentUser.email}</p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Sign in with Google to grant permission to append youth registration rows directly to your Google Sheet.
                  </p>
                )}
              </div>

              <div className="shrink-0">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium transition cursor-pointer"
                  >
                    Sign Out
                  </button>
                ) : (
                  <GoogleSignInButton
                    onClick={handleSignIn}
                    disabled={isSigningIn}
                    text={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                  />
                )}
              </div>
            </div>

            {/* Google Sheet URL or ID Input */}
            <div className="space-y-2">
              <label htmlFor="sheet-url-input" className="block text-sm font-semibold text-slate-800">
                Paste Your Google Sheet Link or Spreadsheet ID
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="sheet-url-input"
                  type="text"
                  value={sheetInput}
                  onChange={(e) => setSheetInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs.../edit"
                  className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 font-mono placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
                />
                <button
                  type="button"
                  onClick={handleConnectSheet}
                  disabled={isLoading}
                  className="px-4 py-2.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white text-sm font-semibold transition whitespace-nowrap cursor-pointer"
                >
                  {isLoading ? 'Connecting...' : 'Connect Sheet'}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Paste the URL of the Google Sheet you created or uploaded (e.g. from Church Teens &amp; Youth Database Tracker).
              </p>
            </div>

            {/* Connected Sheet Status & Controls */}
            {spreadsheetId && (
              <div className="border border-emerald-200 bg-emerald-50/60 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-emerald-950">
                        {sheetInfo?.title || 'Connected Google Sheet'}
                      </p>
                      <p className="text-xs text-emerald-800 font-mono">
                        Target Tab: <span className="font-semibold">{activeSheetTab}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
                    >
                      <span>Open in Google Sheets</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={handleDisconnectSheet}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded-lg hover:bg-rose-50 cursor-pointer"
                    >
                      <Unlink className="w-3 h-3" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                </div>

                {sheetInfo && sheetInfo.sheets.length > 1 && (
                  <div className="flex items-center gap-2 text-xs pt-1">
                    <span className="font-medium text-slate-700">Select Sheet Tab:</span>
                    <select
                      value={activeSheetTab}
                      onChange={(e) => {
                        setActiveSheetTab(e.target.value);
                        onSaveSpreadsheetConfig(spreadsheetId, e.target.value);
                      }}
                      className="rounded border border-emerald-300 bg-white px-2 py-1 text-xs text-slate-800"
                    >
                      {sheetInfo.sheets.map((tab) => (
                        <option key={tab} value={tab}>
                          {tab}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-emerald-200/60">
                  <button
                    type="button"
                    onClick={handleFetchOnlineRows}
                    disabled={isFetchingRows}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100/50 text-xs font-medium transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isFetchingRows ? 'animate-spin' : ''}`} />
                    <span>{isFetchingRows ? 'Syncing...' : 'Fetch & Sync Online Rows to Database'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Quick Option: Create New Google Sheet with 30 columns in Drive */}
            <div className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Don&apos;t have a sheet yet?</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Create a new &quot;Church Teens &amp; Youth Database Tracker&quot; spreadsheet with all 30 columns pre-formatted directly in your Google Drive.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateNewSheet}
                disabled={isCreatingSheet}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold transition whitespace-nowrap cursor-pointer shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>{isCreatingSheet ? 'Creating Sheet...' : 'Create New Sheet in Drive'}</span>
              </button>
            </div>

            {/* Shareable Link Box (Strictly Form Only) */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                    Shareable Youth Registration Link (Form Only)
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    This link opens strictly the data collection form. Youth and parents will not see the database, insights, or administrative settings.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={shareableFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-50 transition cursor-pointer"
                  >
                    <span>Test Form</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyToClipboard(shareableFormUrl);
                      if (ok) {
                        setFeedback({
                          text: 'Form-only link copied! Anyone opening this will see only the registration form.',
                          tone: 'success',
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy Form Link</span>
                  </button>
                </div>
              </div>
              <input
                type="text"
                readOnly
                value={shareableFormUrl}
                className="w-full rounded border border-emerald-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 font-mono"
              />
            </div>
          </div>
        )}

        {/* APPS SCRIPT WEBHOOK TAB */}
        {activeTab === 'webhook' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="webhook-input" className="block text-sm font-semibold text-slate-800">
                Google Apps Script Web App URL
              </label>
              <input
                id="webhook-input"
                type="url"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 font-mono placeholder:text-slate-400 focus:border-indigo-700 focus:ring-2 focus:ring-indigo-700/15 outline-none transition"
              />
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSaveWebhook}
                  className="px-4 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Save Webhook Connection
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectWebhook}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer"
                >
                  Disconnect Webhook
                </button>
              </div>
            </div>

            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Apps Script Webhook Receiver Code
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Open your Google Sheet &rarr; Extensions &rarr; Apps Script &rarr; paste this code and deploy as Web App with &quot;Who has access: Anyone&quot;.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyToClipboard(APPS_SCRIPT_CODE);
                    if (ok) {
                      setScriptCopied(true);
                      setTimeout(() => setScriptCopied(false), 3000);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs transition cursor-pointer shrink-0"
                >
                  {scriptCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{scriptCopied ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <pre className="text-xs leading-relaxed font-mono bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto text-sky-300 max-h-52">
                {APPS_SCRIPT_CODE}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
