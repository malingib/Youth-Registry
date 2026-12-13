import { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Eye, RefreshCw, Share2 } from 'lucide-react';
import { DatabaseTracker } from './components/DatabaseTracker';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { MinistryInsights } from './components/MinistryInsights';
import { RegistrationForm } from './components/RegistrationForm';
import { SheetSyncModal } from './components/SheetSyncModal';

import { googleSignIn, initAuth, logout } from './services/googleAuth';
import { deleteRecordFromSheet, readRecordsFromSheet } from './services/googleSheetsService';
import { AppView, YouthRecord } from './types/youth';
import {
  buildShareableYouthFormUrl,
  copyToClipboard,
  isPublicFormMode,
  loadStoredSheetTitle,
  loadStoredSpreadsheetId,
  loadWebhookUrl,
  saveStoredSheetTitle,
  saveStoredSpreadsheetId,
  saveWebhookUrl,
} from './utils/youthHelpers';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('register');
  const [records, setRecords] = useState<YouthRecord[]>([]);
  const [spreadsheetId, setSpreadsheetId] = useState<string>(() => loadStoredSpreadsheetId());
  const [sheetTitle, setSheetTitle] = useState<string>(() => loadStoredSheetTitle());
  const [webhookUrl, setWebhookUrl] = useState<string>(() => loadWebhookUrl());
  const [editingRecord, setEditingRecord] = useState<YouthRecord | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  const [isPublicMode, setIsPublicMode] = useState<boolean>(() => isPublicFormMode());
  const [copiedPublicLink, setCopiedPublicLink] = useState(false);
  const [isResyncing, setIsResyncing] = useState(false);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  // Initialize Firebase Auth listener for Google Sheets access
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setCurrentUser(user);
        setAccessToken(token);
      },
      () => {
        setCurrentUser(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Online Sheet Fetch helper
  const handleSyncFromSheet = useCallback(async () => {
    if (!spreadsheetId) return;
    const token = accessToken || sessionStorage.getItem('church_google_access_token');
    if (!token) return;
    try {
      const sheetRows = await readRecordsFromSheet(
        spreadsheetId,
        sheetTitle || 'Youth Database',
        token
      );
      setRecords(sheetRows);
    } catch (error) {
      throw error;
    }
  }, [spreadsheetId, sheetTitle, accessToken]);

  // Initial load: If spreadsheet is connected and authorized, fetch online rows on boot
  useEffect(() => {
    if (spreadsheetId) {
      handleSyncFromSheet().catch(() => {});
    }
  }, [spreadsheetId, accessToken, handleSyncFromSheet]);

  const handleManualResync = async () => {
    setIsResyncing(true);
    try {
      if (spreadsheetId && accessToken) {
        await handleSyncFromSheet();
      }
    } finally {
      setIsResyncing(false);
    }
  };

  const handleSaveSpreadsheetConfig = (id: string, title: string) => {
    setSpreadsheetId(id);
    setSheetTitle(title);
    saveStoredSpreadsheetId(id);
    saveStoredSheetTitle(title);
  };

  const handleSaveWebhook = (url: string) => {
    setWebhookUrl(url);
    saveWebhookUrl(url);
  };

  const handleSaveRecord = (record: YouthRecord, isEdit: boolean) => {
    setRecords((prev) => {
      if (isEdit) {
        return prev.map((item) => (item.id === record.id ? record : item));
      }
      return [record, ...prev];
    });
    if (isEdit) {
      setEditingRecord(null);
    }
  };

  const handleEditRecord = (record: YouthRecord) => {
    setEditingRecord(record);
    setActiveView('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRecord = async (id: string) => {
    const record = records.find((item) => item.id === id);
    const token = accessToken || sessionStorage.getItem('church_google_access_token');
    if (!record || !spreadsheetId || !token) throw new Error('Connect Google Sheets and sign in before deleting records.');
    await deleteRecordFromSheet(spreadsheetId, sheetTitle || 'Youth Database', record, token);
    await handleSyncFromSheet();
  };

  const handleImportRecords = (_imported: YouthRecord[], _mode: 'merge' | 'replace') => {
    throw new Error('CSV import is disabled until records can be written directly to Google Sheets.');
  };

  const handleRestoreSampleData = () => {
    // Sample records are intentionally not inserted into the live registry.
  };

  const startNewRegistration = () => {
    setEditingRecord(null);
    setActiveView('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHeaderGoogleSignIn = async () => {
    try {
      await googleSignIn();
    } catch {
      setIsSyncModalOpen(true);
    }
  };

  const handleCopyPublicLink = async () => {
    const url = buildShareableYouthFormUrl({ webhookUrl: webhookUrl || undefined });
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedPublicLink(true);
      setTimeout(() => setCopiedPublicLink(false), 3000);
    }
  };

  const isSheetConnected = Boolean(spreadsheetId && accessToken);

  // =========================================================================
  // DEDICATED PUBLIC YOUTH REGISTRATION MODE (Strictly Form Only)
  // =========================================================================
  if (isPublicMode) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        {/* Clean, distraction-free Public Header */}
        <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-2xs">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-base sm:text-lg">
                Church Teens &amp; Youth Registration
              </span>
            </div>
          </div>
        </header>

        {/* Public Form Only Body */}
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <RegistrationForm
            spreadsheetId={spreadsheetId}
            sheetTitle={sheetTitle}
            accessToken={accessToken}
            currentUser={currentUser}
            webhookUrl={webhookUrl}
            editingRecord={null}
            onCancelEdit={() => {}}
            onSaveRecord={handleSaveRecord}
            onOpenDatabase={() => {}}
            onOpenSyncSettings={() => {}}
            isPublicView={true}
          />
        </main>

        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 bg-white">
          <p>Church Teens &amp; Youth Ministry · All submissions are confidential.</p>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // CHURCH LEADER / ADMIN PORTAL VIEW
  // =========================================================================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => setActiveView('register')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer text-left"
          >
            Youth Ministry Registry
          </button>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Primary Navigation">
            <button
              type="button"
              onClick={() => setActiveView('register')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'register'
                  ? 'border-indigo-700 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Registration
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('database');
                if (spreadsheetId && accessToken) {
                  handleSyncFromSheet().catch(() => {});
                }
              }}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'database'
                  ? 'border-indigo-700 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Database ({records.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('insights');
                if (spreadsheetId && accessToken) {
                  handleSyncFromSheet().catch(() => {});
                }
              }}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                activeView === 'insights'
                  ? 'border-indigo-700 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Insights
            </button>
            <button
              type="button"
              onClick={() => setIsSyncModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isSheetConnected
                    ? 'bg-emerald-500'
                    : spreadsheetId
                      ? 'bg-amber-500'
                      : 'bg-slate-300'
                }`}
                aria-hidden="true"
              />
              <span>
                {isSheetConnected
                  ? 'Sheet Online'
                  : spreadsheetId
                    ? 'Sheet (Sign In)'
                    : 'Sheet Sync'}
              </span>
            </button>
          </nav>

          {/* Zone 3: Primary Action Area */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Resync Button */}
            {spreadsheetId && (
              <button
                type="button"
                onClick={handleManualResync}
                disabled={isResyncing}
                title="Resync data from Google Sheet online"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isResyncing ? 'animate-spin' : ''}`} />
                <span>{isResyncing ? 'Syncing...' : 'Resync'}</span>
              </button>
            )}

            {/* Shareable Public Form Link Button */}
            <button
              type="button"
              onClick={handleCopyPublicLink}
              title="Copy form-only link to share with youth"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedPublicLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedPublicLink ? 'Copied Link!' : 'Copy Form Link'}</span>
            </button>

            {/* Test Form as Youth Button */}
            <button
              type="button"
              onClick={() => setIsPublicMode(true)}
              title="Preview pure registration form as a youth respondent"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              <span>Preview</span>
            </button>

            {currentUser ? (
              <div className="hidden lg:flex items-center gap-2 text-xs text-slate-600">
                <span className="font-medium text-slate-800 truncate max-w-[110px]">
                  {currentUser.displayName || currentUser.email}
                </span>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="hidden xl:block">
                <GoogleSignInButton
                  onClick={handleHeaderGoogleSignIn}
                  text="Sign in"
                  className="py-1.5 px-2.5 text-xs"
                />
              </div>
            )}

            <button
              type="button"
              onClick={startNewRegistration}
              className="px-3.5 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Register
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeView === 'register' && (
          <RegistrationForm
            spreadsheetId={spreadsheetId}
            sheetTitle={sheetTitle}
            accessToken={accessToken}
            currentUser={currentUser}
            webhookUrl={webhookUrl}
            editingRecord={editingRecord}
            onCancelEdit={() => setEditingRecord(null)}
            onSaveRecord={handleSaveRecord}
            onOpenDatabase={() => setActiveView('database')}
            onOpenSyncSettings={() => setIsSyncModalOpen(true)}
            onSignInGoogle={handleHeaderGoogleSignIn}
            isPublicView={false}
          />
        )}

        {activeView === 'database' && (
          <DatabaseTracker
            records={records}
            spreadsheetId={spreadsheetId}
            sheetTitle={sheetTitle}
            accessToken={accessToken}
            onEditRecord={handleEditRecord}
            onDeleteRecord={handleDeleteRecord}
            onImportRecords={handleImportRecords}
            onRestoreSampleData={handleRestoreSampleData}
            onNewRegistration={startNewRegistration}
            onOpenSyncSettings={() => setIsSyncModalOpen(true)}
            onSyncFromSheet={handleSyncFromSheet}
          />
        )}

        {activeView === 'insights' && (
          <MinistryInsights records={records} onEditRecord={handleEditRecord} />
        )}
      </main>

      <SheetSyncModal
        isOpen={isSyncModalOpen}
        currentUser={currentUser}
        accessToken={accessToken}
        spreadsheetId={spreadsheetId}
        sheetTitle={sheetTitle}
        webhookUrl={webhookUrl}
        onSaveSpreadsheetConfig={handleSaveSpreadsheetConfig}
        onSaveWebhook={handleSaveWebhook}
        onRecordsImportedFromSheet={(newRecords) => {
          setRecords(newRecords);
          setActiveView('database');
        }}
        onClose={() => setIsSyncModalOpen(false)}
      />
    </div>
  );
}
