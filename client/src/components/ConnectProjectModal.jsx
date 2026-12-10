import { useEffect, useState } from 'react';
import {
  Plug,
  Globe,
  FolderGit2,
  ExternalLink,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  Terminal,
  Radio,
  Repeat,
  Shuffle,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import { API_BASE_URL, getAuthHeaders } from '../config/api';
import ConfirmModal from './ConfirmModal';

const DETERMINISTIC_CRASH = {
  title: "TypeError: Cannot read properties of undefined (reading 'checkoutTotal')",
  stack:
    "TypeError: Cannot read properties of undefined (reading 'checkoutTotal')\n    at processCheckout (checkout.js:42:18)",
  path: '/checkout',
  priority: 'Medium',
};

const RANDOM_CRASHES = [
  {
    title: 'UnhandledRejection: Failed to fetch /api/v1/payment-intent (504 Gateway Timeout)',
    stack:
      'Error: Gateway Timeout (504) after 10000ms\n    at submitPaymentIntent (src/services/billing.js:88:11)\n    at async handleCompleteOrder (src/pages/Checkout.jsx:114:5)',
    path: '/billing/confirm',
    priority: 'High',
  },
  {
    title: 'ReferenceError: processWebhookEvent is not defined in worker thread',
    stack:
      'ReferenceError: processWebhookEvent is not defined\n    at IncomingMessage.<anonymous> (routes/webhooks.js:31:7)\n    at IncomingMessage.emit (node:events:519:28)',
    path: '/webhooks/stripe',
    priority: 'Critical',
  },
  {
    title: 'RangeError: Maximum call stack size exceeded in useCartSync',
    stack:
      'RangeError: Maximum call stack size exceeded\n    at syncCartState (src/hooks/useCartSync.js:64:9)\n    at CartProvider (src/context/CartContext.jsx:29:5)',
    path: '/cart',
    priority: 'High',
  },
  {
    title: "SyntaxError: Unexpected token '<' while parsing /api/orders JSON",
    stack:
      "SyntaxError: Unexpected token '<', \"<!doctype \"... is not valid JSON\n    at fetchOrderHistory (src/api/orders.js:19:14)",
    path: '/account/orders',
    priority: 'Medium',
  },
];

const maskApiKey = (apiKey) => {
  if (!apiKey || apiKey.length <= 14) return apiKey || '';
  return `${apiKey.slice(0, 8)}••••••••••••${apiKey.slice(-4)}`;
};

const isWorkspaceRemovalResponse = (status, data) =>
  status === 403 &&
  typeof data?.message === 'string' &&
  data.message.toLowerCase().includes('no longer a member');

export default function ConnectProjectModal({
  isOpen,
  project,
  currentUser,
  onClose,
  onProjectUpdated,
  onProjectDeleted,
  onTestBugCaptured,
  onWorkspaceAccessRevoked,
  onToast,
}) {
  const [revealKey, setRevealKey] = useState(false);
  const [keyCopied, setKeyCopied] = useState(false);
  const [snippetTab, setSnippetTab] = useState('browser');
  const [snippetCopied, setSnippetCopied] = useState(false);
  const [isRegeneratingKey, setIsRegeneratingKey] = useState(false);
  const [simulatingMode, setSimulatingMode] = useState(null); // 'repeat' | 'random' | null
  const [isDeletingProject, setIsDeletingProject] = useState(false);
  const [confirmMode, setConfirmMode] = useState(null); // 'regenerate' | 'delete' | null

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !confirmMode && !isRegeneratingKey && !isDeletingProject) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmMode, isRegeneratingKey, isDeletingProject, onClose]);

  if (!isOpen || !project) return null;

  const isAdmin = currentUser?.role === 'Admin';
  const ingestUrl = `${API_BASE_URL}/api/ingest`;

  const browserSnippet = `// Paste once in your app entry file (e.g. main.jsx / index.js)
const reportBug = (title, stack = '') => {
  fetch('${ingestUrl}', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-project-key': '${project.apiKey}',
    },
    body: JSON.stringify({
      title,
      stack,
      pageUrl: window.location.href,
      priority: 'High',
    }),
  }).catch(() => {});
};

window.addEventListener('error', (event) => {
  reportBug(event.message, event.error?.stack || '');
});

window.addEventListener('unhandledrejection', (event) => {
  const err = event.reason;
  reportBug(err?.message || String(err), err?.stack || '');
});`;

  const nodeSnippet = `// Paste once in your server entry file (e.g. index.js / app.js)
const reportServerCrash = (error, priority = 'Critical') => {
  fetch('${ingestUrl}', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-project-key': '${project.apiKey}',
    },
    body: JSON.stringify({
      title: error?.message || String(error),
      stack: error?.stack || '',
      pageUrl: process.env.SERVICE_URL || '${project.liveUrl || ''}',
      priority,
    }),
  }).catch(() => {});
};

process.on('uncaughtException', (err) => reportServerCrash(err, 'Critical'));
process.on('unhandledRejection', (reason) => reportServerCrash(reason, 'High'));`;

  const activeSnippet = snippetTab === 'browser' ? browserSnippet : nodeSnippet;

  const handleCopyKey = () => {
    navigator.clipboard.writeText(project.apiKey || '');
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 2000);
    onToast?.('Project API key copied!', 'success');
  };

  const handleCopySnippet = () => {
    navigator.clipboard.writeText(activeSnippet);
    setSnippetCopied(true);
    setTimeout(() => setSnippetCopied(false), 2000);
    onToast?.('SDK snippet copied to clipboard!', 'success');
  };

  const executeRegenerateKey = async () => {
    if (isRegeneratingKey) return;
    setIsRegeneratingKey(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${project._id}/regenerate-key`,
        {
          method: 'POST',
          headers: getAuthHeaders(),
        }
      );

      const data = await response.json().catch(() => ({}));
      if (isWorkspaceRemovalResponse(response.status, data)) {
        setConfirmMode(null);
        onClose();
        onWorkspaceAccessRevoked?.();
        return;
      }

      if (!response.ok) {
        onToast?.(data?.message || 'Failed to regenerate project API key.', 'error');
        return;
      }

      onProjectUpdated?.(data);
      setRevealKey(true);
      setConfirmMode(null);
      onToast?.('Project API key rotated!', 'success');
    } catch {
      onToast?.('Network error while rotating project API key.', 'error');
    } finally {
      setIsRegeneratingKey(false);
    }
  };

  const executeDeleteProject = async () => {
    if (isDeletingProject) return;
    setIsDeletingProject(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/projects/${project._id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });

      const data = await response.json().catch(() => ({}));
      if (isWorkspaceRemovalResponse(response.status, data)) {
        setConfirmMode(null);
        onClose();
        onWorkspaceAccessRevoked?.();
        return;
      }

      if (!response.ok) {
        onToast?.(data?.message || 'Failed to delete project.', 'error');
        return;
      }

      setConfirmMode(null);
      onProjectDeleted?.(project._id);
      onToast?.(`Deleted "${project.name}". Bugs were kept in All Projects.`, 'info');
      onClose();
    } catch {
      onToast?.('Network error while deleting project.', 'error');
    } finally {
      setIsDeletingProject(false);
    }
  };

  const sendIngestCrash = async (sample, mode) => {
    if (simulatingMode) return;
    setSimulatingMode(mode);

    const baseUrl = (project.liveUrl || '').trim().replace(/\/+$/, '');
    const pageUrl = `${baseUrl || 'https://app.example.com'}${sample.path}`;

    try {
      // Intentionally omit Authorization JWT to verify public x-project-key webhook capture
      const response = await fetch(ingestUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-project-key': project.apiKey,
        },
        body: JSON.stringify({
          title: sample.title,
          stack: sample.stack,
          pageUrl,
          priority: sample.priority,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        onToast?.(data?.message || 'Failed to simulate live crash.', 'error');
        return;
      }

      onTestBugCaptured?.(data);
    } catch {
      onToast?.('Network error while testing live crash webhook.', 'error');
    } finally {
      setSimulatingMode(null);
    }
  };

  const handleSimulateRepeatCrash = () => {
    sendIngestCrash(DETERMINISTIC_CRASH, 'repeat');
  };

  const handleSimulateRandomCrash = () => {
    const sample =
      RANDOM_CRASHES[Math.floor(Math.random() * RANDOM_CRASHES.length)];
    sendIngestCrash(sample, 'random');
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 p-3 sm:p-6"
        onClick={() => {
          if (!confirmMode && !isRegeneratingKey && !isDeletingProject) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-project-modal-title"
          className="bg-white w-full max-w-2xl rounded-3xl border border-[#E8E3D9] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Sticky Header */}
          <div className="bg-white px-5 sm:px-6 py-4 border-b border-[#ECE8DF] flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#1A1918] text-[#DFA142] flex items-center justify-center shrink-0">
                <Plug size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="connect-project-modal-title"
                    className="text-lg sm:text-xl font-bold tracking-tight text-[#1A1918] truncate"
                  >
                    {project.name}
                  </h2>
                  <span className="px-2 py-0.5 rounded-md bg-[#F4F1EA] border border-[#E8E3D9] font-mono text-[11px] font-semibold text-[#1A1918]">
                    {project.key}
                  </span>
                </div>

                {(project.liveUrl || project.repoUrl) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1A1918] font-medium transition-colors"
                      >
                        <Globe size={12} />
                        <span>Live URL</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                    {project.repoUrl && (
                      <a
                        href={project.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#57534E] hover:text-[#1A1918] font-medium transition-colors"
                      >
                        <FolderGit2 size={12} />
                        <span>Repo</span>
                        <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#57534E] hover:text-[#1A1918] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
            {/* Section 1: Project API Key */}
            <section className="bg-[#FAF8F4] border border-[#ECE8DF] rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8C8982]">
                  <KeyRound size={14} className="text-[#9A6B22]" />
                  <span>Project API Key (x-project-key)</span>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setConfirmMode('regenerate')}
                    disabled={isRegeneratingKey}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E8E3D9] hover:border-[#1A1918]/40 text-xs font-semibold text-[#1A1918] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      size={12}
                      className={isRegeneratingKey ? 'animate-spin' : ''}
                    />
                    <span>Regenerate Key</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex-1 flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-[#E8E3D9] rounded-xl min-w-0">
                  <code className="font-mono text-xs sm:text-sm text-[#1A1918] truncate">
                    {revealKey ? project.apiKey : maskApiKey(project.apiKey)}
                  </code>
                  <button
                    type="button"
                    onClick={() => setRevealKey((prev) => !prev)}
                    aria-label={revealKey ? 'Hide API key' : 'Reveal API key'}
                    title={revealKey ? 'Hide API key' : 'Reveal API key'}
                    className="text-[#78756E] hover:text-[#1A1918] p-1 rounded-md transition-colors shrink-0 cursor-pointer"
                  >
                    {revealKey ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                >
                  {keyCopied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{keyCopied ? 'Copied' : 'Copy Key'}</span>
                </button>
              </div>
            </section>

            {/* Section 2: Connect Your Live App */}
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8C8982] flex items-center gap-1.5">
                  <Terminal size={14} className="text-[#1A1918]" />
                  <span>Connect Your Live App</span>
                </h3>

                <div
                  className="inline-flex p-1 bg-[#F4F1EA] border border-[#E8E3D9] rounded-full self-start sm:self-auto"
                  role="tablist"
                  aria-label="SDK snippet target"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={snippetTab === 'browser'}
                    onClick={() => setSnippetTab('browser')}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      snippetTab === 'browser'
                        ? 'bg-[#1A1918] text-white'
                        : 'text-[#57534E] hover:text-[#1A1918]'
                    }`}
                  >
                    Browser JS / React
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={snippetTab === 'node'}
                    onClick={() => setSnippetTab('node')}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      snippetTab === 'node'
                        ? 'bg-[#1A1918] text-white'
                        : 'text-[#57534E] hover:text-[#1A1918]'
                    }`}
                  >
                    Node / Backend
                  </button>
                </div>
              </div>

              <p className="text-xs text-[#78756E] leading-relaxed">
                Paste this once in your app&apos;s entry file. Any uncaught crash automatically appears in this project&apos;s To Do column.
              </p>

              <div className="relative rounded-2xl bg-[#1A1918] text-[#F4F1EA] border border-[#2F2D2B] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
                  <span className="text-[11px] font-mono text-[#A8A39B]">
                    {snippetTab === 'browser' ? 'browser-capture.js' : 'server-capture.js'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySnippet}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    {snippetCopied ? (
                      <>
                        <Check size={12} className="text-[#4ADE80]" />
                        <span>Copied Snippet</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} />
                        <span>Copy Snippet</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 text-[11px] sm:text-xs font-mono overflow-x-auto leading-relaxed">
                  <code>{activeSnippet}</code>
                </pre>
              </div>
            </section>

            {/* Section 3: Live Test Box */}
            <section className="bg-[#FDF6E9] border border-[#EED9B3] rounded-2xl p-4 space-y-3">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-[#1A1918] flex items-center gap-1.5">
                  <Radio size={15} className="text-[#9A6B22]" />
                  <span>Test Live Crash Capture</span>
                </h3>
                <p className="text-xs text-[#78756E] leading-relaxed">
                  Send real unauthenticated crash payloads to <code className="font-mono text-[#1A1918]">/api/ingest</code> using this project&apos;s key without leaving the dashboard.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleSimulateRepeatCrash}
                  disabled={Boolean(simulatingMode)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-xs font-semibold transition-colors active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  {simulatingMode === 'repeat' ? (
                    <>
                      <Loader2 size={14} className="animate-spin text-[#DFA142]" />
                      <span>Sending Repeat...</span>
                    </>
                  ) : (
                    <>
                      <Repeat size={14} className="text-[#DFA142]" />
                      <span>Simulate Repeat Crash</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleSimulateRandomCrash}
                  disabled={Boolean(simulatingMode)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-[#FAF8F4] border border-[#E8E3D9] hover:border-[#1A1918]/40 text-[#1A1918] text-xs font-semibold transition-colors active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  {simulatingMode === 'random' ? (
                    <>
                      <Loader2 size={14} className="animate-spin text-[#9A6B22]" />
                      <span>Sending Crash...</span>
                    </>
                  ) : (
                    <>
                      <Shuffle size={14} className="text-[#57534E]" />
                      <span>Simulate Random Crash</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-[11px] text-[#78756E] leading-relaxed">
                Click twice to see crash grouping (×2), click 5× to see auto-escalation to Critical, or Squash it and click again to trigger an automatic REGRESSION!
              </p>
            </section>
          </div>

          {/* Sticky Footer */}
          <div className="px-5 sm:px-6 py-3.5 border-t border-[#ECE8DF] bg-white flex items-center justify-between gap-3 shrink-0">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setConfirmMode('delete')}
                disabled={isDeletingProject}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-50 hover:bg-red-100 border border-red-200/80 text-red-700 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Delete Project</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmMode === 'regenerate'}
        title="Regenerate API Key?"
        message={`Rotating the key for "${project.name}" immediately invalidates the old x-project-key. Connected apps will need the updated snippet to report crashes.`}
        confirmText={isRegeneratingKey ? 'Regenerating...' : 'Regenerate Key'}
        variant="primary"
        isLoading={isRegeneratingKey}
        onConfirm={executeRegenerateKey}
        onCancel={() => {
          if (!isRegeneratingKey) setConfirmMode(null);
        }}
      />

      <ConfirmModal
        isOpen={confirmMode === 'delete'}
        title={`Delete ${project.name}?`}
        message={`Are you sure you want to delete "${project.name}"? Existing bugs linked to this project will be preserved in All Projects.`}
        confirmText={isDeletingProject ? 'Deleting...' : 'Delete Project'}
        variant="danger"
        isLoading={isDeletingProject}
        onConfirm={executeDeleteProject}
        onCancel={() => {
          if (!isDeletingProject) setConfirmMode(null);
        }}
      />
    </>
  );
}
