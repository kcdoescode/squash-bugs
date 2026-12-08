import { useState } from 'react';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#5C4A3D]/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FDF8EE] w-full max-w-2xl p-6 md:p-8 rounded-[2rem] shadow-2xl border-2 border-white max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-full bg-[#F4B976] text-white shadow-sm">
              <Users size={22} />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-[#5C4A3D] leading-tight">
                {workspaceName}
              </h2>
              <p className="text-xs font-bold uppercase tracking-wider text-[#A88B6E] mt-0.5">
                {memberCount} {memberCount === 1 ? 'Member' : 'Members'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close team modal"
            className="p-2 rounded-full bg-white text-[#A88B6E] hover:text-[#5C4A3D] border border-[#E5D4C3] transition-colors shadow-sm"
          >
            <X size={18} />
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-600 text-xs md:text-sm font-bold">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Admin Invite Code Card */}
        {isAdmin && inviteCode && (
          <div className="mb-6 bg-white p-4 md:p-5 rounded-3xl border border-[#E5D4C3] shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A88B6E] mb-1">
                  <KeyRound size={13} />
                  <span>Workspace Invite Code</span>
                </div>
                <p className="font-mono text-lg md:text-xl font-bold text-[#5C4A3D] tracking-widest">
                  {inviteCode}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyInviteCode}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FDF8EE] border border-[#E5D4C3] text-[#5C4A3D] hover:bg-[#F4B976]/15 text-xs font-bold transition-colors"
                >
                  {copiedCode ? (
                    <>
                      <Check size={14} className="text-green-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} className="text-[#A88B6E]" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleRegenerateCode}
                  disabled={isRegenerating}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F4B976] hover:bg-[#EAA962] text-white text-xs font-bold transition-all shadow-sm disabled:opacity-60 active:scale-95"
                >
                  <RefreshCw
                    size={14}
                    className={isRegenerating ? 'animate-spin' : ''}
                  />
                  <span>
                    {isRegenerating ? 'Regenerating...' : 'Regenerate Code'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Members List */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-3">
          {members.length === 0 ? (
            <div className="bg-white/70 rounded-3xl border border-[#E5D4C3] p-8 text-center text-sm text-[#A88B6E]">
              No team members found in this workspace.
            </div>
          ) : (
            members.map((member) => {
              const isCurrentUser = member._id === currentUser?._id;
              const isMemberAdmin = member.role === 'Admin';
              const isRemoving = removingMemberId === member._id;

              return (
                <div
                  key={member._id}
                  className="bg-white p-4 rounded-3xl border border-[#E5D4C3] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                        isMemberAdmin
                          ? 'bg-[#F4B976] text-white shadow-sm'
                          : 'bg-[#FDF8EE] text-[#5C4A3D] border border-[#E5D4C3]'
                      }`}
                    >
                      {getInitials(member.name)}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#5C4A3D] truncate">
                          {member.name}
                        </span>
                        {isCurrentUser && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F4B976]/20 text-[#5C4A3D] border border-[#F4B976]/40">
                            You
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#A88B6E] truncate">
                        {member.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                        isMemberAdmin
                          ? 'bg-[#F4B976]/20 text-[#5C4A3D] border border-[#F4B976]/50'
                          : 'bg-[#FDF8EE] text-[#A88B6E] border border-[#E5D4C3]'
                      }`}
                    >
                      {isMemberAdmin && (
                        <Shield size={11} className="text-[#EAA962]" />
                      )}
                      {member.role}
                    </span>

                    {isAdmin && !isCurrentUser && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(member)}
                        disabled={isRemoving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold transition-colors disabled:opacity-60"
                      >
                        <UserMinus size={13} />
                        <span>{isRemoving ? 'Removing...' : 'Remove'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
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
