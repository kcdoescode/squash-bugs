import { useEffect, useState } from 'react';
import {
  Users,
  X,
  Copy,
  Check,
  RefreshCw,
  Shield,
  UserMinus,
  KeyRound,
  AlertCircle,
} from 'lucide-react';
import { API_BASE_URL, getAuthHeaders } from '../config/api';
import ConfirmModal from './ConfirmModal';

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const isWorkspaceRemovalResponse = (status, data) =>
  status === 403 &&
  typeof data?.message === 'string' &&
  data.message.toLowerCase().includes('no longer a member');

export default function TeamModal({
  isOpen,
  onClose,
  workspace,
  members = [],
  currentUser,
  onInviteCodeUpdated,
  onMemberRemoved,
  onWorkspaceAccessRevoked,
  onToast,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState(null);
  const [error, setError] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    if (!isOpen || confirmAction) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmAction, onClose]);

  if (!isOpen) return null;

  const isAdmin = currentUser?.role === 'Admin';
  const inviteCode = workspace?.inviteCode || currentUser?.inviteCode || '';
  const memberCount = workspace?.memberCount ?? members.length;
  const workspaceName =
    workspace?.name || currentUser?.organizationName || 'Workspace';

  const handleCopyInviteCode = () => {
    if (!inviteCode) return;
    navigator.clipboard?.writeText(inviteCode).catch(() => {});
    setCopiedCode(true);
    onToast?.('Invite code copied!', 'success');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const executeRegenerateCode = async () => {
    setError('');
    setIsRegenerating(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/org/regenerate-code`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await response.json().catch(() => ({}));

      if (isWorkspaceRemovalResponse(response.status, data)) {
        onWorkspaceAccessRevoked?.();
        return;
      }

      if (response.ok && data.inviteCode) {
        onInviteCodeUpdated?.(data.inviteCode);
        onToast?.('Invite code regenerated!', 'success');
      } else {
        const message = data?.message || 'Failed to regenerate invite code.';
        setError(message);
        onToast?.(message, 'error');
      }
    } catch {
      const message = 'Network error while regenerating invite code.';
      setError(message);
      onToast?.(message, 'error');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleRegenerateCode = () => {
    setConfirmAction({
      title: 'Regenerate Invite Code?',
      message:
        'Generate a new invite code? Your previous invite code will stop working immediately.',
      confirmText: 'Regenerate Code',
      variant: 'primary',
      onConfirm: () => {
        setConfirmAction(null);
        executeRegenerateCode();
      },
    });
  };

  const executeRemoveMember = async (member) => {
    setError('');
    setRemovingMemberId(member._id);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/org/members/${member._id}`,
        {
          method: 'DELETE',
          headers: getAuthHeaders(),
        }
      );
      const data = await response.json().catch(() => ({}));

      if (isWorkspaceRemovalResponse(response.status, data)) {
        onWorkspaceAccessRevoked?.();
        return;
      }

      if (response.ok) {
        await onMemberRemoved?.();
        onToast?.(`${member.name} removed from workspace.`, 'info');
      } else {
        const message = data?.message || 'Failed to remove team member.';
        setError(message);
        onToast?.(message, 'error');
      }
    } catch {
      const message = 'Network error while removing team member.';
      setError(message);
      onToast?.(message, 'error');
    } finally {
      setRemovingMemberId(null);
    }
  };

  const handleRemoveMember = (member) => {
    setConfirmAction({
      title: `Remove ${member.name}?`,
      message: `Remove ${member.name} from ${workspaceName}? Any bugs assigned to them will become unassigned.`,
      confirmText: 'Remove Member',
      variant: 'danger',
      onConfirm: () => {
        setConfirmAction(null);
        executeRemoveMember(member);
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-modal-title"
        className="bg-white w-full max-w-2xl rounded-3xl border border-[#E8E3D9] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 bg-white px-5 sm:px-6 py-4 border-b border-[#ECE8DF] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#F4F1EA] border border-[#E8E3D9] text-[#1A1918] flex items-center justify-center shrink-0">
              <Users size={19} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="team-modal-title"
                  className="text-lg sm:text-xl font-bold tracking-tight text-[#1A1918] truncate"
                >
                  {workspaceName}
                </h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F4F1EA] text-[#57534E] text-xs font-semibold tabular-nums shrink-0">
                  {memberCount} {memberCount === 1 ? 'member' : 'members'}
                </span>
              </div>
              <p className="text-xs text-[#78756E] mt-0.5">
                Workspace directory and access management
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close team modal"
            className="w-9 h-9 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#78756E] hover:text-[#1A1918] flex items-center justify-center transition-colors shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Admin Invite Code Card */}
          {isAdmin && inviteCode && (
            <div className="bg-[#F9F7F3] border border-[#E8E3D9] rounded-2xl p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#78756E] mb-1">
                    <KeyRound size={13} className="text-[#DFA142]" />
                    <span>Workspace Invite Code</span>
                  </div>
                  <p className="font-mono uppercase text-lg sm:text-xl font-bold text-[#1A1918] tracking-widest tabular-nums">
                    {inviteCode}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInviteCode}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#DCD6CA] hover:bg-[#F4F1EA] text-[#1A1918] text-xs font-semibold transition-colors"
                  >
                    {copiedCode ? (
                      <>
                        <Check size={14} className="text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} className="text-[#78756E]" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleRegenerateCode}
                    disabled={isRegenerating}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#DCD6CA] hover:bg-[#F4F1EA] text-[#1A1918] text-xs font-semibold transition-colors disabled:opacity-60"
                  >
                    <RefreshCw
                      size={14}
                      className={`text-[#78756E] ${isRegenerating ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {isRegenerating ? 'Regenerating...' : 'Regenerate'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Members List */}
          {members.length === 0 ? (
            <div className="bg-[#F9F7F3] rounded-2xl border border-[#E8E3D9] p-8 text-center text-sm text-[#78756E]">
              No team members found in this workspace.
            </div>
          ) : (
            <div className="border border-[#E8E3D9] rounded-2xl divide-y divide-[#ECE8DF] bg-white overflow-hidden">
              {members.map((member) => {
                const isCurrentUser = member._id === currentUser?._id;
                const isMemberAdmin = member.role === 'Admin';
                const isRemoving = removingMemberId === member._id;

                return (
                  <div
                    key={member._id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF9F6] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-semibold text-xs shrink-0 ${
                          isMemberAdmin
                            ? 'bg-[#1A1918] text-white'
                            : 'bg-[#F4F1EA] text-[#1A1918] border border-[#E8E3D9]'
                        }`}
                      >
                        {getInitials(member.name)}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#1A1918] truncate">
                            {member.name}
                          </span>
                          {isCurrentUser && (
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FDF6E9] border border-[#EED9B3] text-[#8F6018]">
                              You
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#78756E] truncate">
                          {member.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          isMemberAdmin
                            ? 'bg-[#1A1918] text-white'
                            : 'bg-[#F4F1EA] text-[#57534E]'
                        }`}
                      >
                        {isMemberAdmin && (
                          <Shield size={11} className="text-[#DFA142]" />
                        )}
                        {member.role}
                      </span>

                      {isAdmin && !isCurrentUser && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member)}
                          disabled={isRemoving}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 text-xs font-medium transition-colors disabled:opacity-60"
                        >
                          <UserMinus size={13} />
                          <span>{isRemoving ? 'Removing...' : 'Remove'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmText={confirmAction?.confirmText}
        variant={confirmAction?.variant}
        onConfirm={() => confirmAction?.onConfirm?.()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
