import { useEffect, useState } from 'react';
import {
  FolderKanban,
  Globe,
  FolderGit2,
  X,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { API_BASE_URL, getAuthHeaders } from '../config/api';

const suggestProjectKey = (name) => {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  if (words.length >= 2) {
    const initials = words.map((word) => word[0]).join('').toUpperCase().slice(0, 6);
    if (initials.length >= 2) return initials;
  }

  const compact = words.join('').toUpperCase();
  return compact.slice(0, 4);
};

const isWorkspaceRemovalResponse = (status, data) =>
  status === 403 &&
  typeof data?.message === 'string' &&
  data.message.toLowerCase().includes('no longer a member');

export default function ProjectModal({
  isOpen,
  onClose,
  onCreated,
  onWorkspaceAccessRevoked,
  onToast,
}) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const suggestedKey = suggestProjectKey(name);

  const resetForm = () => {
    setName('');
    setKey('');
    setLiveUrl('');
    setRepoUrl('');
    setErrorMessage('');
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Project name is required.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await fetch(`${API_BASE_URL}/api/projects`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: trimmedName,
          key: key.trim().toUpperCase(),
          liveUrl: liveUrl.trim(),
          repoUrl: repoUrl.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (isWorkspaceRemovalResponse(response.status, data)) {
        resetForm();
        onClose();
        onWorkspaceAccessRevoked?.();
        return;
      }

      if (!response.ok) {
        setErrorMessage(data?.message || 'Failed to create project.');
        return;
      }

      onCreated?.(data);
      onToast?.(`Project "${data.name}" created!`, 'success');
      resetForm();
      onClose();
    } catch {
      setErrorMessage('Network error while creating project.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 p-3 sm:p-6"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-modal-title"
        className="bg-white w-full max-w-md rounded-3xl border border-[#E8E3D9] shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-white px-5 sm:px-6 py-4 border-b border-[#ECE8DF] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FDF6E9] border border-[#EED9B3] text-[#9A6B22] flex items-center justify-center shrink-0">
              <FolderKanban size={18} />
            </div>
            <div className="min-w-0">
              <h2
                id="project-modal-title"
                className="text-lg font-bold tracking-tight text-[#1A1918]"
              >
                New Project
              </h2>
              <p className="text-xs text-[#78756E] truncate">
                Track manual bugs &amp; live runtime crashes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#57534E] hover:text-[#1A1918] flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
            {errorMessage && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200/80 text-red-700 text-xs font-medium flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="project-name-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
              >
                Project Name
              </label>
              <input
                id="project-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Web Storefront"
                className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#8C8982] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="project-key-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
              >
                Short Key (Optional)
              </label>
              <input
                id="project-key-input"
                type="text"
                maxLength={6}
                value={key}
                onChange={(e) =>
                  setKey(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6))
                }
                placeholder={suggestedKey ? `${suggestedKey} (auto)` : 'e.g. WEB'}
                className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm font-mono uppercase tracking-wider text-[#1A1918] placeholder-[#8C8982] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="project-live-url-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
              >
                Live App URL (Optional)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Globe size={15} className="text-[#8C8982]" />
                </div>
                <input
                  id="project-live-url-input"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://myapp.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#8C8982] transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="project-repo-url-input"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
              >
                GitHub / Repo URL (Optional)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <FolderGit2 size={15} className="text-[#8C8982]" />
                </div>
                <input
                  id="project-repo-url-input"
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/org/repo"
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#8C8982] transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="px-5 sm:px-6 py-4 border-t border-[#ECE8DF] bg-white flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="flex-1 py-2.5 px-4 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-2.5 px-4 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-sm font-semibold transition-colors active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create Project</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
