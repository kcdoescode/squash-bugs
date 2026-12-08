import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Disc, LogOut, Plus, Bug as BugIcon, CircleDashed, CheckCircle2, Copy, Check, ArrowRight, MessageSquare, MessageSquarePlus, Bot, Sparkles, User as UserIcon, Edit2, Save, X, Search, Filter, Clock, Hash, Trash2, Image as ImageIcon, Users, ArrowUpDown, UserCheck, AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
import { API_BASE_URL, getAuthHeaders } from '../config/api';
import TeamModal from '../components/TeamModal';
import ToastContainer from '../components/ToastContainer';
import ConfirmModal from '../components/ConfirmModal';
import SquashConfetti from '../components/SquashConfetti';

const theme = {
  bg: "bg-[#FDF8EE]",
  textDark: "text-[#5C4A3D]",
  textLight: "text-[#A88B6E]",
  primary: "bg-[#F4B976]",
  primaryHover: "hover:bg-[#EAA962]",
  cardBg: "bg-white/60",
  inputBorder: "border-[#E5D4C3]",
};

const PRIORITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const EXTERNAL_AI_PROVIDERS = [
  {
    name: 'ChatGPT',
    url: 'https://chatgpt.com/',
    icon: MessageSquare,
    hoverClass: 'hover:border-green-400 hover:text-green-600',
  },
  {
    name: 'Gemini',
    url: 'https://gemini.google.com/',
    icon: Sparkles,
    hoverClass: 'hover:border-blue-400 hover:text-blue-600',
  },
  {
    name: 'Claude',
    url: 'https://claude.ai/new',
    icon: Bot,
    hoverClass: 'hover:border-orange-400 hover:text-orange-600',
  },
];

const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const isWorkspaceRemovalError = (status, data) =>
  status === 403 &&
  typeof data?.message === 'string' &&
  data.message.toLowerCase().includes('no longer a member');

const BugAssigneePill = ({ assignee }) => (
  <span
    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDF8EE] border border-[#E5D4C3] text-[#5C4A3D] text-[10px] font-bold max-w-[130px]"
    title={`Assigned to ${assignee.name}`}
  >
    <span className="w-4 h-4 rounded-full bg-[#F4B976] text-white flex items-center justify-center text-[9px] font-bold shrink-0">
      {getInitials(assignee.name)}
    </span>
    <span className="truncate">{assignee.name}</span>
  </span>
);

const BugCardTags = ({ tags, isTagging, badgeClassName, wrapperClassName = '' }) => {
  if (tags && tags.length > 0) {
    return (
      <div className={`flex flex-wrap gap-1 mb-2 ${wrapperClassName}`.trim()}>
        {tags.map((tag, idx) => (
          <span key={idx} className={badgeClassName}>
            {tag}
          </span>
        ))}
      </div>
    );
  }

  if (isTagging) {
    return (
      <div className="flex flex-wrap gap-1 mb-2">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 bg-purple-50 text-purple-600 border border-purple-200 rounded-md uppercase tracking-wider animate-pulse">
          <Sparkles size={10} />
          <span>AI tagging...</span>
        </span>
      </div>
    );
  }

  return null;
};

const EmptyColumnState = ({ hasActiveFilters, hasAnyBugs, onClearFilters, icon: Icon, message }) => {
  if (hasActiveFilters && hasAnyBugs) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center text-center p-6">
        <div className="w-14 h-14 mb-3 rounded-full bg-white border border-[#E5D4C3] flex items-center justify-center shadow-sm">
          <Search size={24} className="text-[#A88B6E]" />
        </div>
        <p className="text-sm font-bold text-[#5C4A3D] mb-1.5">No matching bugs</p>
        <button
          type="button"
          onClick={onClearFilters}
          className="text-xs font-bold text-[#F4B976] hover:text-[#5C4A3D] underline underline-offset-4 transition-colors"
        >
          Clear filters
        </button>
      </div>
    );
  }

  return (
    <div className="flex-grow flex flex-col items-center justify-center text-center p-6 opacity-75">
      <div className="w-14 h-14 mb-3 rounded-full bg-white/80 border border-[#E5D4C3] flex items-center justify-center">
        <Icon size={26} className="text-[#A88B6E]" />
      </div>
      <p className="text-xs md:text-sm font-bold text-[#A88B6E]">{message}</p>
    </div>
  );
};

const formatAIResponse = (text) => {
    if (!text) return "";
    return text.replace(/\*\*(.*?)\*\*/g, '$1'); 
};

const timeAgo = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const seconds = Math.floor((new Date() - date) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + "y ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + "m ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + "d ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + "h ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + "m ago";
    return "Just now";
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [bugs, setBugs] = useState([]);
  
  const [isFetching, setIsFetching] = useState(true);
  const [isNewBugModalOpen, setIsNewBugModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const [selectedBug, setSelectedBug] = useState(null);
  const [isEditingBug, setIsEditingBug] = useState(false);
  const [editBugData, setEditBugData] = useState({ title: '', description: '', priority: '', assignedTo: '' });
  const [bugIdCopied, setBugIdCopied] = useState(false);

  const [members, setMembers] = useState([]);
  const [workspaceInfo, setWorkspaceInfo] = useState(null);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  
  // NEW: Comment States
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  
  const [aiTab, setAiTab] = useState('solution');
  const [generatedPrompt, setGeneratedPrompt] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [launchedProvider, setLaunchedProvider] = useState('');
  const launchTimerRef = useRef(null);
  const [aiSolution, setAiSolution] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isSavingAiComment, setIsSavingAiComment] = useState(false);
  const [aiSavedToComments, setAiSavedToComments] = useState(false);

  const [bugSummary, setBugSummary] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  
  const [newBug, setNewBug] = useState({ title: '', description: '', priority: 'Medium', assignedTo: '' });
  const [imagePreview, setImagePreview] = useState(null); 
  const [isCreatingBug, setIsCreatingBug] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [taggingBugIds, setTaggingBugIds] = useState([]);
  const tagSyncTimeoutsRef = useRef(new Set());

  const [toasts, setToasts] = useState([]);
  const toastCounterRef = useRef(0);
  const [bugToDelete, setBugToDelete] = useState(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [isResettingDemo, setIsResettingDemo] = useState(false);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info') => {
    toastCounterRef.current += 1;
    const id = `${Date.now()}-${toastCounterRef.current}`;
    setToasts((prev) => [...prev, { id, message, type }]);
  }, []);
  const [duplicates, setDuplicates] = useState([]);
  const [hasCheckedDuplicates, setHasCheckedDuplicates] = useState(false);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const [duplicateCheckError, setDuplicateCheckError] = useState(''); 

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('');
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [draggingBugId, setDraggingBugId] = useState(null);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const handleCreateOwnWorkspace = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/signup');
  };

  const handleResetDemo = async () => {
    if (isResettingDemo) return;
    setIsResettingDemo(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/demo/reset`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      if (await handleWorkspaceRemovalIfForbidden(response)) return;
      if (response.ok) {
        closeExpandedBug();
        setIsTeamModalOpen(false);
        await Promise.all([fetchBugs(), fetchMembers()]);
        addToast('Demo workspace restored to fresh sample data!', 'success');
      } else {
        const errorData = await response.json().catch(() => ({}));
        addToast(errorData?.message || 'Failed to reset demo workspace.', 'error');
      }
    } catch {
      addToast('Network error while resetting demo workspace.', 'error');
    } finally {
      setIsResettingDemo(false);
    }
  };

  const handleWorkspaceRemovalIfForbidden = async (response) => {
    if (response.status !== 403) return false;
    const data = await response.clone().json().catch(() => ({}));
    if (isWorkspaceRemovalError(response.status, data)) {
      handleLogout();
      return true;
    }
    return false;
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token) {
      navigate('/login');
    } else if (userData) {
      const parsedUser = JSON.parse(userData);
      setUser(parsedUser);
      fetchBugs(); 
      fetchMembers();
    }
  }, [navigate]);

  const fetchBugs = async () => {
    try {
      setIsFetching(true);
      const response = await fetch(`${API_BASE_URL}/api/bugs`, {
        headers: getAuthHeaders()
      });
      if (await handleWorkspaceRemovalIfForbidden(response)) return;
      if (response.ok) {
        const data = await response.json();
        setBugs(data);
        setSelectedBug((prev) => (prev ? data.find((b) => b._id === prev._id) || prev : prev));
      }
    } catch (error) {
      console.error("Failed to fetch bugs", error);
    } finally {
      setIsFetching(false);
    }
  };

  const fetchMembers = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/org/members`, {
        headers: getAuthHeaders()
      });
      if (await handleWorkspaceRemovalIfForbidden(response)) return;
      if (response.ok) {
        const data = await response.json();
        setMembers(data.members || []);
        setWorkspaceInfo(data.workspace || null);
        if (data.workspace?.inviteCode) {
          handleInviteCodeUpdated(data.workspace.inviteCode);
        }
      }
    } catch (error) {
      console.error("Failed to fetch members", error);
    }
  };

  const handleInviteCodeUpdated = (newCode) => {
    setUser((prev) => {
      if (!prev || prev.inviteCode === newCode) return prev;
      const updatedUser = { ...prev, inviteCode: newCode };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    });
    setWorkspaceInfo((prev) => (prev ? { ...prev, inviteCode: newCode } : prev));
  };

  const handleMemberRemoved = async () => {
    await Promise.all([fetchMembers(), fetchBugs()]);
  };

  const copyInviteCode = () => {
    if (user?.inviteCode) {
      navigator.clipboard?.writeText(user.inviteCode).catch(() => {});
      setCopied(true);
      addToast('Invite code copied!', 'success');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyBugId = (id) => {
      navigator.clipboard.writeText(id);
      setBugIdCopied(true);
      setTimeout(() => setBugIdCopied(false), 2000);
  };

  const handleImageChange = (e) => {
      const file = e.target.files[0];
      if (file) {
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onloadend = () => {
              setImagePreview(reader.result); 
          };
      }
  };

  const resetDuplicateCheck = () => {
      setDuplicates([]);
      setHasCheckedDuplicates(false);
      setDuplicateCheckError('');
  };

  const openNewBugModal = () => {
      resetDuplicateCheck();
      setIsNewBugModalOpen(true);
  };

  const closeNewBugModal = () => {
      setIsNewBugModalOpen(false);
      resetDuplicateCheck();
  };

  const handleCheckDuplicates = async () => {
      if ((!newBug.title.trim() && !newBug.description.trim()) || isCheckingDuplicates) return;
      setIsCheckingDuplicates(true);
      setDuplicateCheckError('');

      try {
        const response = await fetch(`${API_BASE_URL}/api/bugs/check-duplicates`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            title: newBug.title,
            description: newBug.description,
          }),
        });

        if (await handleWorkspaceRemovalIfForbidden(response)) return;

        if (response.ok) {
          const data = await response.json();
          setDuplicates(data.duplicates || []);
          setHasCheckedDuplicates(true);
        } else {
          const errorData = await response.json().catch(() => ({}));
          setDuplicateCheckError(errorData?.message || 'Failed to check for duplicates.');
          setHasCheckedDuplicates(false);
        }
      } catch {
        setDuplicateCheckError('Network error while checking for duplicates.');
        setHasCheckedDuplicates(false);
      } finally {
        setIsCheckingDuplicates(false);
      }
  };

  const syncTagsForBug = async (bugId, isRetry = false) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/bugs`, {
        headers: getAuthHeaders(),
      });

      if (await handleWorkspaceRemovalIfForbidden(response)) return;

      if (!response.ok) {
        if (!isRetry) {
          scheduleTagSyncCheck(bugId, 7000, true);
        } else {
          setTaggingBugIds((prev) => prev.filter((id) => id !== bugId));
        }
        return;
      }

      const data = await response.json();
      setBugs((prev) =>
        prev.map((bug) => {
          const fresh = data.find((b) => b._id === bug._id);
          return fresh ? { ...bug, tags: fresh.tags } : bug;
        })
      );
      setSelectedBug((prev) => {
        if (!prev) return prev;
        const fresh = data.find((b) => b._id === prev._id);
        return fresh ? { ...prev, tags: fresh.tags } : prev;
      });

      const syncedBug = data.find((b) => b._id === bugId);
      if (!syncedBug || (syncedBug.tags && syncedBug.tags.length > 0)) {
        setTaggingBugIds((prev) => prev.filter((id) => id !== bugId));
      } else if (!isRetry) {
        scheduleTagSyncCheck(bugId, 7000, true);
      } else {
        setTaggingBugIds((prev) => prev.filter((id) => id !== bugId));
      }
    } catch {
      if (!isRetry) {
        scheduleTagSyncCheck(bugId, 7000, true);
      } else {
        setTaggingBugIds((prev) => prev.filter((id) => id !== bugId));
      }
    }
  };

  const scheduleTagSyncCheck = (bugId, delayMs, isRetry = false) => {
    const timerId = setTimeout(() => {
      tagSyncTimeoutsRef.current.delete(timerId);
      syncTagsForBug(bugId, isRetry);
    }, delayMs);
    tagSyncTimeoutsRef.current.add(timerId);
  };

  const handleCreateBug = async (e) => {
    e.preventDefault();
    if (isCreatingBug) return;
    setIsCreatingBug(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/bugs`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
            ...newBug,
            assignedTo: newBug.assignedTo || null,
            image: imagePreview 
        }),
      });

      if (await handleWorkspaceRemovalIfForbidden(response)) return;

      if (response.ok) {
        const createdBug = await response.json();
        setBugs((prev) => [createdBug, ...prev]);
        setTaggingBugIds((prev) =>
          prev.includes(createdBug._id) ? prev : [...prev, createdBug._id]
        );
        closeNewBugModal();
        setNewBug({ title: '', description: '', priority: 'Medium', assignedTo: '' });
        setImagePreview(null);
        addToast('Bug reported! AI is tagging it in the background.', 'ai');
        scheduleTagSyncCheck(createdBug._id, 3000, false);
      } else {
        const errorData = await response.json().catch(() => ({}));
        addToast(errorData?.message || 'Failed to report bug.', 'error');
      }
    } catch (error) {
      console.error("Error creating bug", error);
      addToast('Network error while creating bug.', 'error');
    } finally {
      setIsCreatingBug(false);
    }
  };

  const handleUpdateStatus = async (bugId, newStatus, e) => {
    if (e) e.stopPropagation(); 

    const previousBug = bugs.find((bug) => bug._id === bugId);
    if (previousBug?.status === newStatus) return;
    
    const originalBugs = [...bugs];
    setBugs((prev) => prev.map(bug => bug._id === bugId ? { ...bug, status: newStatus } : bug));

    try {
      const response = await fetch(`${API_BASE_URL}/api/bugs/${bugId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });

      if (await handleWorkspaceRemovalIfForbidden(response)) return;

      if (response.ok) {
        const updated = await response.json();
        setBugs((prev) => prev.map(bug => bug._id === bugId ? updated : bug));
        if (selectedBug && selectedBug._id === bugId) setSelectedBug(updated);

        if (newStatus === 'Squashed' && previousBug?.status !== 'Squashed') {
          setConfettiKey((prev) => prev + 1);
          addToast('Bug squashed! Nice work!', 'success');
        } else {
          addToast(`Moved to ${newStatus}.`, 'info');
        }
      } else {
        setBugs(originalBugs);
        const errorData = await response.json().catch(() => ({}));
        addToast(errorData?.message || 'Failed to update bug status.', 'error');
      }
    } catch (error) {
      console.error("Error updating bug", error);
      setBugs(originalBugs);
      addToast('Network error while updating bug status.', 'error');
    }
  };

  const handleAssignBug = async (bugId, assignedToId) => {
    const originalBugs = [...bugs];
    const nextAssignee = members.find((member) => member._id === assignedToId) || null;

    setBugs((prev) =>
      prev.map((bug) => (bug._id === bugId ? { ...bug, assignedTo: nextAssignee } : bug))
    );
    setSelectedBug((prev) =>
      prev && prev._id === bugId ? { ...prev, assignedTo: nextAssignee } : prev
    );
    setEditBugData((prev) => ({ ...prev, assignedTo: assignedToId }));

    try {
      const response = await fetch(`${API_BASE_URL}/api/bugs/${bugId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ assignedTo: assignedToId || null }),
      });

      if (await handleWorkspaceRemovalIfForbidden(response)) return;

      if (response.ok) {
        const updated = await response.json();
        setBugs((prev) => prev.map((bug) => (bug._id === bugId ? updated : bug)));
        setSelectedBug((prev) => (prev && prev._id === bugId ? updated : prev));
        addToast('Assignee updated.', 'success');
      } else {
        setBugs(originalBugs);
        const errorData = await response.json().catch(() => ({}));
        addToast(errorData?.message || 'Failed to update assignee.', 'error');
        const reverted = originalBugs.find((bug) => bug._id === bugId);
        if (reverted) {
          setSelectedBug((prev) => (prev && prev._id === bugId ? reverted : prev));
          setEditBugData((prev) => ({
            ...prev,
            assignedTo: reverted.assignedTo?._id || '',
          }));
        }
      }
    } catch (error) {
      console.error("Error assigning bug", error);
      setBugs(originalBugs);
      addToast('Network error while updating assignee.', 'error');
      const reverted = originalBugs.find((bug) => bug._id === bugId);
      if (reverted) {
        setSelectedBug((prev) => (prev && prev._id === bugId ? reverted : prev));
        setEditBugData((prev) => ({
          ...prev,
          assignedTo: reverted.assignedTo?._id || '',
        }));
      }
    }
  };

  const handleSaveEdit = async () => {
      if (isSavingEdit || !selectedBug) return;
      setIsSavingEdit(true);
      try {
        const canModifyAssignee =
          user.role === 'Admin' ||
          !selectedBug.assignedTo ||
          selectedBug.assignedTo._id === user._id;

        const payload = {
          title: editBugData.title,
          description: editBugData.description,
          priority: editBugData.priority,
        };

        if (canModifyAssignee) {
          payload.assignedTo = editBugData.assignedTo || null;
        }

        const response = await fetch(`${API_BASE_URL}/api/bugs/${selectedBug._id}`, {
          method: 'PUT',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });

        if (await handleWorkspaceRemovalIfForbidden(response)) return;

        if (response.ok) {
          const updated = await response.json();
          setBugs((prev) => prev.map(b => b._id === selectedBug._id ? updated : b));
          setSelectedBug(updated);
          setIsEditingBug(false);
          addToast('Bug updated.', 'success');
        } else {
          const errorData = await response.json().catch(() => ({}));
          addToast(errorData?.message || 'Failed to save edits.', 'error');
        }
      } catch (error) {
        console.error("Error saving edits", error);
        addToast('Network error while saving edits.', 'error');
      } finally {
        setIsSavingEdit(false);
      }
  };

  const handleDeleteBug = (bug) => {
      setBugToDelete(bug);
  };

  const confirmDeleteBug = async () => {
      if (!bugToDelete) return;
      const bugId = bugToDelete._id;
      setBugToDelete(null);

      const originalBugs = [...bugs];
      setBugs((prev) => prev.filter(b => b._id !== bugId));
      closeExpandedBug();

      try {
          const response = await fetch(`${API_BASE_URL}/api/bugs/${bugId}`, {
              method: 'DELETE',
              headers: getAuthHeaders()
          });

          if (await handleWorkspaceRemovalIfForbidden(response)) return;

          if (response.ok) {
              addToast('Bug deleted.', 'info');
          } else {
              setBugs(originalBugs); 
              const errorData = await response.json().catch(() => ({}));
              addToast(`Failed to delete bug: ${errorData?.message || 'Server error'}`, 'error');
          }
      } catch (error) {
          console.error("Error deleting bug", error);
          setBugs(originalBugs); 
          addToast('A network error occurred while trying to delete the bug.', 'error');
      }
  };

  // --- NEW: Handle Add Comment ---
  const handleAddComment = async (e) => {
      e.preventDefault();
      if (!newComment.trim()) return;
      setIsSubmittingComment(true);
      
      try {
          const response = await fetch(`${API_BASE_URL}/api/bugs/${selectedBug._id}/comments`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({ text: newComment })
          });

          if (await handleWorkspaceRemovalIfForbidden(response)) return;
          
          if (response.ok) {
              const updatedBug = await response.json();
              setBugs((prev) => prev.map(b => b._id === updatedBug._id ? updatedBug : b));
              setSelectedBug(updatedBug);
              setNewComment('');
              addToast('Comment added.', 'success');
          } else {
              const errorData = await response.json().catch(() => ({}));
              addToast(`Failed to add comment: ${errorData?.message || 'Server error'}`, 'error');
          }
      } catch (error) {
          console.error("Error adding comment", error);
          addToast('A network error occurred while adding the comment.', 'error');
      } finally {
          setIsSubmittingComment(false);
      }
  };

  const handleAskAI = async () => {
      if (!selectedBug) return;
      setIsAiLoading(true);
      setAiSavedToComments(false);
      
      try {
          const response = await fetch(`${API_BASE_URL}/api/bugs/analyze`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({
                  title: selectedBug.title,
                  description: selectedBug.description
              })
          });

          if (await handleWorkspaceRemovalIfForbidden(response)) return;
          
          if (response.ok) {
              const data = await response.json();
              setAiSolution(data.solution);
          } else {
              setAiSolution("Error connecting to the AI server.");
              addToast('Error connecting to the AI server.', 'error');
          }
      } catch (error) {
          setAiSolution("Network error while trying to reach the AI.");
          addToast('Network error while trying to reach the AI.', 'error');
      } finally {
          setIsAiLoading(false);
      }
  };

  const handleSaveAiFixToComments = async () => {
      if (!selectedBug || !aiSolution || isSavingAiComment || aiSavedToComments) return;
      setIsSavingAiComment(true);

      try {
          const response = await fetch(`${API_BASE_URL}/api/bugs/${selectedBug._id}/comments`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({
                  text: `AI Suggested Fix:\n\n${formatAIResponse(aiSolution)}`
              })
          });

          if (await handleWorkspaceRemovalIfForbidden(response)) return;

          if (response.ok) {
              const updatedBug = await response.json();
              setBugs((prev) => prev.map((b) => (b._id === updatedBug._id ? updatedBug : b)));
              setSelectedBug(updatedBug);
              setAiSavedToComments(true);
              addToast('AI fix saved to comments!', 'success');
          } else {
              const errorData = await response.json().catch(() => ({}));
              addToast(`Failed to save AI fix to comments: ${errorData?.message || 'Server error'}`, 'error');
          }
      } catch {
          addToast('A network error occurred while saving the AI fix to comments.', 'error');
      } finally {
          setIsSavingAiComment(false);
      }
  };

  const handleSummarizeBug = async () => {
      if (!selectedBug?.description?.trim() || isSummarizing) return;
      setIsSummarizing(true);
      setSummaryError('');

      try {
          const response = await fetch(`${API_BASE_URL}/api/bugs/summarize`, {
              method: 'POST',
              headers: getAuthHeaders(),
              body: JSON.stringify({
                  title: selectedBug.title,
                  description: selectedBug.description
              })
          });

          if (await handleWorkspaceRemovalIfForbidden(response)) return;

          if (response.ok) {
              const data = await response.json();
              setBugSummary(data.summary || '');
          } else {
              const errorData = await response.json().catch(() => ({}));
              setSummaryError(errorData?.message || 'Failed to generate TL;DR summary.');
          }
      } catch {
          setSummaryError('Network error while generating TL;DR summary.');
      } finally {
          setIsSummarizing(false);
      }
  };

  const generatePrompt = () => {
      if (!selectedBug) return;
      const prompt = `I am a developer working on a web application. I have encountered a bug and I need help troubleshooting it.

Bug Title: ${selectedBug.title}
Severity/Priority: ${selectedBug.priority}
Current Status: ${selectedBug.status}

Bug Description:
${selectedBug.description}

Based on this information, please:
1. Provide a short summary of potential causes for this issue.
2. Suggest 2-3 specific areas in the code or architecture I should investigate.
3. If the description is too vague, please tell me exactly what files, code snippets, or error logs you need me to provide to diagnose this properly.`;
      setGeneratedPrompt(prompt);
  };

  const copyPrompt = () => {
      navigator.clipboard?.writeText(generatedPrompt).catch(() => {});
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
  };

  const handleLaunchExternalAI = (url, providerName) => {
      if (generatedPrompt) {
          navigator.clipboard?.writeText(generatedPrompt).catch(() => {});
      }
      setLaunchedProvider(providerName);
      if (launchTimerRef.current) {
          clearTimeout(launchTimerRef.current);
      }
      launchTimerRef.current = setTimeout(() => {
          setLaunchedProvider('');
          launchTimerRef.current = null;
      }, 2500);
      window.open(url, '_blank', 'noopener,noreferrer');
  };

  useEffect(() => () => {
      if (launchTimerRef.current) {
          clearTimeout(launchTimerRef.current);
      }
      tagSyncTimeoutsRef.current.forEach((timerId) => clearTimeout(timerId));
      tagSyncTimeoutsRef.current.clear();
  }, []);

  const closeExpandedBug = useCallback(() => {
      setSelectedBug(null); 
      setGeneratedPrompt('');
      setPromptCopied(false);
      setLaunchedProvider('');
      setAiSolution('');
      setAiTab('solution');
      setIsEditingBug(false);
      setAiSavedToComments(false);
      setIsSavingAiComment(false);
      setBugSummary('');
      setIsSummarizing(false);
      setSummaryError('');
  }, []);

  useEffect(() => {
      if (!selectedBug || bugToDelete) return undefined;
      const handleKeyDown = (e) => {
          if (e.key === 'Escape') {
              closeExpandedBug();
          }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBug, bugToDelete, closeExpandedBug]);

  const openExpandedBug = (bug) => {
      setSelectedBug(bug);
      setGeneratedPrompt('');
      setPromptCopied(false);
      setLaunchedProvider('');
      setAiSolution('');
      setAiTab('solution');
      setIsEditingBug(false);
      setAiSavedToComments(false);
      setIsSavingAiComment(false);
      setBugSummary('');
      setIsSummarizing(false);
      setSummaryError('');
      setEditBugData({
        title: bug.title,
        description: bug.description,
        priority: bug.priority,
        assignedTo: bug.assignedTo?._id || '',
      });
  };

  const handleViewDuplicateBug = (dupId) => {
      const matchedBug = bugs.find((bug) => bug._id === dupId);
      closeNewBugModal();
      if (matchedBug) {
          openExpandedBug(matchedBug);
      }
  };

  const handleTextareaInput = (e) => {
      e.target.style.height = 'auto';
      e.target.style.height = `${e.target.scrollHeight}px`;
  };

  if (!user) return null;

  const allTags = Array.from(new Set(bugs.flatMap(bug => bug.tags || []))).sort();

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedTag !== '' ||
    selectedPriority !== '' ||
    assignedToMe;

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedTag('');
    setSelectedPriority('');
    setAssignedToMe(false);
  };

  const filteredBugs = bugs
    .filter(bug => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = 
        bug.title.toLowerCase().includes(query) || 
        bug.description.toLowerCase().includes(query) ||
        bug._id.includes(searchQuery.trim()); 
        
      const matchesTag = selectedTag === '' || (bug.tags && bug.tags.includes(selectedTag));
      const matchesPriority = selectedPriority === '' || bug.priority === selectedPriority;
      const matchesAssignee = !assignedToMe || bug.assignedTo?._id === user._id;
      return matchesSearch && matchesTag && matchesPriority && matchesAssignee;
    })
    .sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortBy === 'priority') {
        const rankDiff = (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
        if (rankDiff !== 0) return rankDiff;
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  const todoBugs = filteredBugs.filter(b => b.status === 'To Do');
  const inProgressBugs = filteredBugs.filter(b => b.status === 'In Progress');
  const squashedBugs = filteredBugs.filter(b => b.status === 'Squashed');

  const totalBugsCount = bugs.length;
  const inProgressCount = bugs.filter((b) => b.status === 'In Progress').length;
  const criticalOpenCount = bugs.filter(
    (b) => b.priority === 'Critical' && b.status !== 'Squashed'
  ).length;
  const squashedCount = bugs.filter((b) => b.status === 'Squashed').length;
  const squashRate =
    totalBugsCount > 0 ? Math.round((squashedCount / totalBugsCount) * 100) : 0;

  const SkeletonCard = () => (
      <div className="bg-white p-4 rounded-3xl shadow-sm border border-[#E5D4C3] animate-pulse flex flex-col h-32">
          <div className="flex justify-between items-start mb-2">
              <div className="h-5 bg-gray-200 rounded-full w-16"></div>
          </div>
          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="mt-auto flex gap-2">
              <div className="h-4 bg-gray-200 rounded w-12"></div>
              <div className="h-4 bg-gray-200 rounded w-12"></div>
          </div>
      </div>
  );

  return (
    <div className={`min-h-screen ${theme.bg} font-sans p-4 md:p-6 relative`}>
      <nav className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-full ${theme.primary} text-white`}>
            <Disc size={24} />
          </div>
          <div>
            <h1 className={`text-2xl font-bold ${theme.textDark}`}>Squash Bugs</h1>
            {user?.organizationName && (
               <p className={`text-xs font-bold uppercase tracking-wider ${theme.textLight}`}>{user.organizationName}</p>
            )}
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 md:gap-4 w-full md:w-auto justify-between md:justify-end">
          {user?.role === 'Admin' && user?.inviteCode && (
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full shadow-sm border border-[#E5D4C3] flex-1 md:flex-none justify-center">
               <span className={`text-xs font-bold ${theme.textLight}`}>INVITE CODE:</span>
               <span className={`font-mono font-bold ${theme.textDark} tracking-widest`}>{user.inviteCode}</span>
               <button onClick={copyInviteCode} className={`p-1 rounded-md hover:bg-gray-100 transition-colors ${copied ? 'text-green-500' : theme.textLight}`}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
               </button>
            </div>
          )}
          <div className="flex items-center gap-2 md:gap-4">
            <button
              type="button"
              onClick={() => setIsTeamModalOpen(true)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full bg-white border-2 border-[#E5D4C3] ${theme.textDark} hover:border-[#F4B976] transition-colors font-bold text-sm shadow-sm`}
            >
              <Users size={16} className="text-[#F4B976]" />
              <span>Team ({members.length})</span>
            </button>
            <span className={`font-medium ${theme.textDark} hidden md:inline`}>Hi, {user.name}</span>
            <button 
              onClick={handleLogout}
              className={`flex items-center gap-2 px-4 py-2 rounded-full border-2 border-[#E5D4C3] ${theme.textDark} hover:bg-white transition-colors`}
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </nav>

      {(user?.isDemo || user?.email === 'demo@squashbugs.app') && (
        <div className="mb-5 px-4 py-3 rounded-2xl bg-[#F4B976]/15 border border-[#F4B976]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 text-xs md:text-sm font-medium text-[#5C4A3D]">
            <Sparkles size={16} className="text-[#EAA962] shrink-0" />
            <span>
              <strong className="font-bold">Live Demo Mode</strong> — Feel free to drag cards, test AI tools, or inspect team controls.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDemo}
              disabled={isResettingDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#E5D4C3] hover:border-[#F4B976] text-[#5C4A3D] text-xs font-bold transition-colors shadow-sm disabled:opacity-60"
            >
              <RotateCcw size={13} className={isResettingDemo ? 'animate-spin' : ''} />
              <span>{isResettingDemo ? 'Resetting...' : 'Reset Demo'}</span>
            </button>
            <button
              type="button"
              onClick={handleCreateOwnWorkspace}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F4B976] hover:bg-[#EAA962] text-white text-xs font-bold transition-all shadow-sm active:scale-95"
            >
              <span>Create Workspace</span>
            </button>
          </div>
        </div>
      )}

      {/* Workspace Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="bg-white/80 px-4 py-3 rounded-2xl border border-[#E5D4C3] shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${theme.textLight}`}>
              Total Bugs
            </p>
            <p className={`text-xl md:text-2xl font-bold ${theme.textDark} leading-tight mt-0.5`}>
              {totalBugsCount}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-[#FDF8EE] border border-[#E5D4C3] text-[#F4B976]">
            <Disc size={18} />
          </div>
        </div>

        <div className="bg-white/80 px-4 py-3 rounded-2xl border border-[#E5D4C3] shadow-sm flex items-center justify-between gap-3">
          <div>
            <p className={`text-[10px] font-bold uppercase tracking-wider ${theme.textLight}`}>
              In Progress
            </p>
            <p className={`text-xl md:text-2xl font-bold ${theme.textDark} leading-tight mt-0.5`}>
              {inProgressCount}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-100 text-blue-500">
            <BugIcon size={18} />
          </div>
        </div>

        <div
          className={`px-4 py-3 rounded-2xl border shadow-sm flex items-center justify-between gap-3 transition-colors ${
            criticalOpenCount > 0
              ? 'bg-rose-50/90 border-rose-200'
              : 'bg-white/80 border-[#E5D4C3]'
          }`}
        >
          <div>
            <p
              className={`text-[10px] font-bold uppercase tracking-wider ${
                criticalOpenCount > 0 ? 'text-rose-600' : theme.textLight
              }`}
            >
              Critical Open
            </p>
            <p
              className={`text-xl md:text-2xl font-bold leading-tight mt-0.5 ${
                criticalOpenCount > 0 ? 'text-rose-700' : theme.textDark
              }`}
            >
              {criticalOpenCount}
            </p>
          </div>
          <div
            className={`p-2.5 rounded-xl border ${
              criticalOpenCount > 0
                ? 'bg-rose-100 border-rose-200 text-rose-600'
                : 'bg-[#FDF8EE] border-[#E5D4C3] text-[#A88B6E]'
            }`}
          >
            <AlertTriangle size={18} />
          </div>
        </div>

        <div className="bg-white/80 px-4 py-3 rounded-2xl border border-[#E5D4C3] shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-wider ${theme.textLight}`}>
                Squash Rate
              </p>
              <p className={`text-xl md:text-2xl font-bold ${theme.textDark} leading-tight mt-0.5`}>
                {squashRate}%
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-green-50 border border-green-200 text-green-600">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#E5D4C3]/50 overflow-hidden">
            <div
              className="h-full rounded-full bg-green-500 transition-all duration-500 ease-out"
              style={{ width: `${squashRate}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center mb-6 gap-3">
        <div className="flex-1 flex flex-wrap items-center gap-3 w-full">
           <div className="relative flex-1 min-w-[220px] sm:max-w-xs">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className={theme.textLight} size={18} />
              </div>
              <input 
                type="text" 
                placeholder="Search bugs by title, description, or ID..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-11 pr-4 py-2.5 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} text-sm transition-colors`}
              />
           </div>
           <div className="relative min-w-[145px] flex-1 sm:flex-none">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Filter className={theme.textLight} size={16} />
              </div>
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                aria-label="Filter by tag"
                className={`w-full pl-10 pr-8 py-2.5 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} text-sm appearance-none transition-colors cursor-pointer`}
              >
                <option value="">All Tags</option>
                {allTags.map(tag => (
                  <option key={tag} value={tag}>{tag}</option>
                ))}
              </select>
           </div>
           <div className="relative min-w-[150px] flex-1 sm:flex-none">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Filter className={theme.textLight} size={16} />
              </div>
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                aria-label="Filter by priority"
                className={`w-full pl-10 pr-8 py-2.5 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} text-sm appearance-none transition-colors cursor-pointer`}
              >
                <option value="">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
           </div>
           <div className="relative min-w-[160px] flex-1 sm:flex-none">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <ArrowUpDown className={theme.textLight} size={16} />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort bugs"
                className={`w-full pl-10 pr-8 py-2.5 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} text-sm appearance-none transition-colors cursor-pointer`}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="priority">Highest Priority</option>
              </select>
           </div>
           <button
             type="button"
             onClick={() => setAssignedToMe((prev) => !prev)}
             aria-pressed={assignedToMe}
             className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border-2 text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
               assignedToMe
                 ? 'bg-[#F4B976] text-white border-[#F4B976] shadow-sm'
                 : `bg-white ${theme.textDark} ${theme.inputBorder} hover:border-[#F4B976]`
             }`}
           >
             <UserCheck size={16} />
             <span>Assigned to Me</span>
           </button>
           {hasActiveFilters && (
             <button
               type="button"
               onClick={clearFilters}
               className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-full bg-white/80 border-2 ${theme.inputBorder} ${theme.textLight} hover:text-[#5C4A3D] hover:bg-white text-xs font-bold transition-colors whitespace-nowrap`}
             >
               <X size={14} />
               <span>Clear Filters</span>
             </button>
           )}
        </div>

        <button 
          onClick={openNewBugModal}
          className={`flex items-center justify-center w-full lg:w-auto gap-2 px-6 py-2.5 rounded-full ${theme.primary} ${theme.primaryHover} text-white font-bold transition-all shadow-md active:scale-95 whitespace-nowrap`}
        >
          <Plus size={20} />
          New Bug
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <div 
          className={`flex flex-col gap-4 p-4 rounded-[2rem] ${theme.cardBg} border border-white/50 h-[70vh] overflow-y-auto shadow-sm`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
              if (draggingBugId) handleUpdateStatus(draggingBugId, 'To Do', null);
          }}
        >
          <h3 className={`font-bold ${theme.textDark} flex items-center gap-2 px-2`}>
            <CircleDashed size={18} className="text-[#A88B6E]" /> To Do ({todoBugs.length})
          </h3>
          {isFetching ? (
              <><SkeletonCard /><SkeletonCard /></>
          ) : todoBugs.length === 0 ? (
              <EmptyColumnState
                hasActiveFilters={hasActiveFilters}
                hasAnyBugs={bugs.length > 0}
                onClearFilters={clearFilters}
                icon={CheckCircle2}
                message="All clear! No bugs waiting."
              />
          ) : todoBugs.map(bug => (
            <div 
                key={bug._id} 
                draggable
                onDragStart={() => setDraggingBugId(bug._id)}
                onDragEnd={() => setDraggingBugId(null)}
                onClick={() => openExpandedBug(bug)}
                className={`bg-white p-4 rounded-3xl shadow-sm border border-[#E5D4C3] cursor-pointer hover:-translate-y-1 hover:shadow-md transition-all duration-200 group flex flex-col ${draggingBugId === bug._id ? 'opacity-50 scale-95' : ''} ${bug.priority === 'Critical' ? 'border-l-4 border-l-red-400' : bug.priority === 'High' ? 'border-l-4 border-l-orange-400' : bug.priority === 'Medium' ? 'border-l-4 border-l-yellow-400' : 'border-l-4 border-l-gray-300'}`}
            >
              <div className="flex justify-between items-start mb-2">
                <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${bug.priority === 'Critical' ? 'bg-red-100 text-red-600' : bug.priority === 'High' ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-600'}`}>
                    {bug.priority}
                </span>
                <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1"><Clock size={10} /> {timeAgo(bug.createdAt)}</span>
              </div>
              <h4 className={`font-bold ${theme.textDark} mb-1`}>{bug.title}</h4>
              <div className="mt-auto pt-3">
                  <BugCardTags
                    tags={bug.tags}
                    isTagging={taggingBugIds.includes(bug._id)}
                    badgeClassName="text-[10px] font-bold px-2 py-0.5 bg-purple-100 text-purple-600 rounded-md uppercase tracking-wider"
                  />
                  <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-gray-100">
                      <div className="flex items-center gap-2 min-w-0">
                          {bug.createdBy && (
                              <div className="flex items-center gap-1.5 text-[#A88B6E] min-w-0">
                                  <UserIcon size={12} className="shrink-0" />
                                  <span className="text-[10px] font-medium truncate">{bug.createdBy.name}</span>
                              </div>
                          )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                          {bug.assignedTo && <BugAssigneePill assignee={bug.assignedTo} />}
                          {bug.imageUrl && <ImageIcon size={14} className="text-gray-400" />}
                      </div>
                  </div>
              </div>
            </div>
          ))}
        </div>

        <div 
           className={`flex flex-col gap-4 p-4 rounded-[2rem] ${theme.cardBg} border border-white/50 h-[70vh] overflow-y-auto shadow-sm`}
           onDragOver={(e) => e.preventDefault()}
           onDrop={(e) => {
              if (draggingBugId) handleUpdateStatus(draggingBugId, 'In Progress', null);
           }}
        >
          <h3 className={`font-bold ${theme.textDark} flex items-center gap-2 px-2`}>
            <BugIcon size={18} className="text-blue-400" /> In Progress ({inProgressBugs.length})
          </h3>
          {isFetching ? (
              <SkeletonCard />
          ) : inProgressBugs.length === 0 ? (
              <EmptyColumnState
                hasActiveFilters={hasActiveFilters}
                hasAnyBugs={bugs.length > 0}
                onClearFilters={clearFilters}
                icon={BugIcon}
                message="Nothing in progress right now."
              />
          ) : inProgressBugs.map(bug => (
             <div 
                key={bug._id} 
                draggable
                onDragStart={() => setDraggingBugId(bug._id)}
                onDragEnd={() => setDraggingBugId(null)}
                onClick={() => openExpandedBug(bug)}
                className={`bg-white p-4 rounded-3xl shadow-sm border border-[#E5D4C3] cursor-pointer hover:-translate-y-1 hover:shadow-md transition-all duration-200 group flex flex-col ${draggingBugId === bug._id ? 'opacity-50 scale-95' : ''} ${bug.priority === 'Critical' ? 'border-l-4 border-l-red-400' : bug.priority === 'High' ? 'border-l-4 border-l-orange-400' : bug.priority === 'Medium' ? 'border-l-4 border-l-yellow-400' : 'border-l-4 border-l-gray-300'}`}
             >
             <div className="flex justify-between items-start mb-2">
               <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${bug.priority === 'Critical' ? 'bg-red-100 text-red-600' : bug.priority === 'High' ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-600'}`}>
                    {bug.priority}
                </span>
               <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1"><Clock size={10} /> {timeAgo(bug.createdAt)}</span>
             </div>
             <h4 className={`font-bold ${theme.textDark} mb-1`}>{bug.title}</h4>
              <div className="mt-auto pt-3">
                  <BugCardTags
                    tags={bug.tags}
                    isTagging={taggingBugIds.includes(bug._id)}
                    badgeClassName="text-[10px] font-bold px-2 py-0.5 bg-blue-50 text-blue-600 rounded-md uppercase tracking-wider"
                  />
                  <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-gray-100">
                      <div className="flex items-center gap-2 min-w-0">
                          {bug.createdBy && (
                              <div className="flex items-center gap-1.5 text-[#A88B6E] min-w-0">
                                  <UserIcon size={12} className="shrink-0" />
                                  <span className="text-[10px] font-medium truncate">{bug.createdBy.name}</span>
                              </div>
                          )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                          {bug.assignedTo && <BugAssigneePill assignee={bug.assignedTo} />}
                          {bug.imageUrl && <ImageIcon size={14} className="text-gray-400" />}
                      </div>
                  </div>
              </div>
           </div>
          ))}
        </div>

        <div 
           className={`flex flex-col gap-4 p-4 rounded-[2rem] ${theme.cardBg} border border-white/50 h-[70vh] overflow-y-auto shadow-sm`}
           onDragOver={(e) => e.preventDefault()}
           onDrop={(e) => {
              if (draggingBugId) handleUpdateStatus(draggingBugId, 'Squashed', null);
           }}
        >
          <h3 className={`font-bold ${theme.textDark} flex items-center gap-2 px-2`}>
            <CheckCircle2 size={18} className="text-green-500" /> Squashed ({squashedBugs.length})
          </h3>
          {isFetching ? (
              <SkeletonCard />
          ) : squashedBugs.length === 0 ? (
              <EmptyColumnState
                hasActiveFilters={hasActiveFilters}
                hasAnyBugs={bugs.length > 0}
                onClearFilters={clearFilters}
                icon={Sparkles}
                message="No squashed bugs yet — time to squash one!"
              />
          ) : squashedBugs.map(bug => (
             <div 
                key={bug._id} 
                draggable
                onDragStart={() => setDraggingBugId(bug._id)}
                onDragEnd={() => setDraggingBugId(null)}
                onClick={() => openExpandedBug(bug)}
                className={`bg-white p-4 rounded-3xl shadow-sm border border-[#E5D4C3] opacity-60 cursor-pointer hover:opacity-100 hover:-translate-y-1 hover:shadow-md transition-all duration-200 flex flex-col ${draggingBugId === bug._id ? 'opacity-30 scale-95' : ''} ${bug.priority === 'Critical' ? 'border-l-4 border-l-red-400' : bug.priority === 'High' ? 'border-l-4 border-l-orange-400' : bug.priority === 'Medium' ? 'border-l-4 border-l-yellow-400' : 'border-l-4 border-l-gray-300'}`}
             >
             <div className="flex justify-between items-start mb-2">
               <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider ${bug.priority === 'Critical' ? 'bg-red-100 text-red-600' : bug.priority === 'High' ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-600'}`}>
                    {bug.priority}
                </span>
                <span className="text-[10px] font-bold text-gray-400 flex items-center gap-1"><Clock size={10} /> {timeAgo(bug.updatedAt)}</span>
             </div>
             <h4 className={`font-bold line-through ${theme.textDark} mb-1`}>{bug.title}</h4>

              <div className="mt-auto pt-3">
                  <BugCardTags
                    tags={bug.tags}
                    isTagging={taggingBugIds.includes(bug._id)}
                    badgeClassName="text-[10px] font-bold px-2 py-0.5 bg-gray-200 text-gray-500 rounded-md uppercase tracking-wider"
                    wrapperClassName="opacity-60"
                  />
                  <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-gray-200 opacity-60">
                      <div className="flex items-center gap-2 min-w-0">
                          {bug.createdBy && (
                              <div className="flex items-center gap-1.5 text-gray-500 min-w-0">
                                  <UserIcon size={12} className="shrink-0" />
                                  <span className="text-[10px] font-medium truncate">{bug.createdBy.name}</span>
                              </div>
                          )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                          {bug.assignedTo && <BugAssigneePill assignee={bug.assignedTo} />}
                          {bug.imageUrl && <ImageIcon size={14} className="text-gray-400" />}
                      </div>
                  </div>
              </div>
           </div>
          ))}
        </div>
      </div>

      {/* NEW BUG MODAL */}
      {isNewBugModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#5C4A3D]/40 backdrop-blur-sm p-4 md:p-6">
          <div className="bg-[#FDF8EE] w-full max-w-lg p-6 md:p-8 rounded-[2rem] shadow-2xl border-2 border-white max-h-[90vh] overflow-y-auto">
            <h2 className={`text-2xl font-bold ${theme.textDark} mb-6`}>Report a Bug</h2>
            <form onSubmit={handleCreateBug} className="space-y-4">
              <div>
                <label className={`block text-sm font-bold ${theme.textDark} mb-1 px-2`}>Title</label>
                <input 
                  type="text" required
                  value={newBug.title}
                  onChange={e => {
                    setNewBug({...newBug, title: e.target.value});
                    resetDuplicateCheck();
                  }}
                  className={`w-full px-5 py-3 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark}`}
                  placeholder="e.g. Login button unresponsive"
                />
              </div>
              
              <div>
                <label className={`block text-sm font-bold ${theme.textDark} mb-1 px-2`}>Description</label>
                <textarea 
                  required rows="3"
                  onInput={handleTextareaInput}
                  value={newBug.description}
                  onChange={e => {
                    setNewBug({...newBug, description: e.target.value});
                    resetDuplicateCheck();
                  }}
                  className={`w-full px-5 py-3 bg-white border-2 ${theme.inputBorder} rounded-2xl focus:outline-none focus:border-[#F4B976] ${theme.textDark} resize-none overflow-hidden`}
                  placeholder="Steps to reproduce..."
                ></textarea>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleCheckDuplicates}
                    disabled={(!newBug.title.trim() && !newBug.description.trim()) || isCheckingDuplicates}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border-2 border-[#E5D4C3] ${theme.textDark} hover:border-[#F4B976] hover:bg-[#FFFDF9] text-xs font-bold transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {isCheckingDuplicates ? (
                      <>
                        <CircleDashed size={14} className="animate-spin text-[#F4B976]" />
                        <span>Checking for duplicates...</span>
                      </>
                    ) : (
                      <>
                        <Search size={14} className="text-[#F4B976]" />
                        <span>Check Duplicates</span>
                      </>
                    )}
                  </button>

                  {hasCheckedDuplicates && duplicates.length === 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-green-50 border border-green-200 text-green-700 text-xs font-bold">
                      <CheckCircle2 size={14} />
                      <span>No similar open bugs found — clear to report!</span>
                    </span>
                  )}
                </div>

                {duplicateCheckError && (
                  <p className="text-xs font-bold text-red-500 px-2">{duplicateCheckError}</p>
                )}

                {hasCheckedDuplicates && duplicates.length > 0 && (
                  <div className="bg-amber-50/90 border-2 border-[#F4B976] rounded-2xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-[#5C4A3D] font-bold text-xs uppercase tracking-wider">
                      <AlertTriangle size={15} className="text-[#EAA962] shrink-0" />
                      <span>Potential Duplicates Found</span>
                    </div>

                    <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                      {duplicates.map((dup) => (
                        <div
                          key={dup._id}
                          className="bg-white p-3 rounded-2xl border border-[#E5D4C3] shadow-sm space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-xs md:text-sm font-bold ${theme.textDark} leading-snug`}>
                              {dup.title}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleViewDuplicateBug(dup._id)}
                              className="shrink-0 px-3 py-1 rounded-full bg-[#FDF8EE] border border-[#E5D4C3] hover:border-[#F4B976] text-[#5C4A3D] text-[11px] font-bold transition-colors"
                            >
                              View Bug
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FDF8EE] border border-[#E5D4C3] text-[#A88B6E] uppercase tracking-wider">
                              {dup.status}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                dup.similarity === 'High'
                                  ? 'bg-red-100 text-red-700 border border-red-200'
                                  : 'bg-amber-100 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {dup.similarity} Match
                            </span>
                          </div>

                          <p className="text-xs text-[#A88B6E] leading-relaxed">
                            {dup.reason}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className={`block text-sm font-bold ${theme.textDark} mb-1 px-2`}>Priority</label>
                <select 
                  value={newBug.priority} onChange={e => setNewBug({...newBug, priority: e.target.value})}
                  className={`w-full px-5 py-3 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} appearance-none`}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>

              <div>
                <label className={`block text-sm font-bold ${theme.textDark} mb-1 px-2`}>Assign To</label>
                <select
                  value={newBug.assignedTo}
                  onChange={(e) => setNewBug({ ...newBug, assignedTo: e.target.value })}
                  className={`w-full px-5 py-3 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} appearance-none cursor-pointer`}
                >
                  <option value="">Unassigned</option>
                  {user.role === 'Admin' ? (
                    members.map((member) => (
                      <option key={member._id} value={member._id}>
                        {member.name}{member._id === user._id ? ' (You)' : ''}
                      </option>
                    ))
                  ) : (
                    <option value={user._id}>Me ({user.name})</option>
                  )}
                </select>
              </div>

              <div>
                <label className={`block text-sm font-bold ${theme.textDark} mb-1 px-2`}>Attach Screenshot (Optional)</label>
                <label className={`flex flex-col items-center justify-center w-full h-32 px-4 transition bg-white border-2 border-dashed ${theme.inputBorder} rounded-2xl hover:bg-gray-50 cursor-pointer`}>
                    {imagePreview ? (
                        <div className="relative w-full h-full flex items-center justify-center">
                           <img src={imagePreview} alt="Preview" className="max-h-full rounded-lg object-contain" />
                           <div className="absolute inset-0 bg-black/40 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
                               <span className="text-white font-bold text-sm">Change Image</span>
                           </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                            <ImageIcon size={24} className="text-gray-400 mb-2" />
                            <p className="text-sm text-gray-500"><span className="font-semibold">Click to upload</span></p>
                        </div>
                    )}
                    <input type="file" className="hidden" accept="image/png, image/jpeg, image/gif" onChange={handleImageChange} />
                </label>
              </div>

              <div className="flex gap-4 mt-8">
                <button type="button" onClick={closeNewBugModal} className="flex-1 py-3 rounded-full bg-white text-[#A88B6E] font-bold border-2 border-[#E5D4C3] hover:bg-gray-50 transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={isCreatingBug} className={`flex-1 py-3 rounded-full ${theme.primary} ${theme.primaryHover} text-white font-bold transition-all shadow-md active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed flex justify-center items-center gap-2`}>
                  {isCreatingBug ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>{(imagePreview || newBug.image) ? 'Uploading & Saving...' : 'Saving Bug...'}</span>
                    </>
                  ) : 'Save Bug'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXPANDED BUG / AI MODAL */}
      {selectedBug && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#5C4A3D]/40 backdrop-blur-sm p-2 md:p-4"
          onClick={closeExpandedBug}
        >
            <div
              className="bg-[#FDF8EE] relative w-full max-w-5xl h-[95vh] md:h-[80vh] flex flex-col md:flex-row rounded-[1.5rem] md:rounded-[2rem] shadow-2xl border-2 border-white overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
                <button
                  type="button"
                  onClick={closeExpandedBug}
                  aria-label="Close modal"
                  title="Close"
                  className="md:hidden absolute top-4 right-4 z-20 p-2 rounded-full bg-white text-[#A88B6E] hover:text-[#5C4A3D] hover:bg-[#FDF8EE] transition-colors shadow-sm border border-[#E5D4C3]"
                >
                  <X size={18} />
                </button>
                
                {/* Left Side: Bug Details */}
                <div className="w-full md:w-1/2 h-1/2 md:h-auto flex-1 p-5 md:p-8 border-b md:border-b-0 md:border-r border-[#E5D4C3] overflow-y-auto flex flex-col relative">
                    
                    <div className="absolute top-4 right-14 md:top-8 md:right-8 flex gap-2 z-10">
                        {(selectedBug.createdBy?._id === user._id || user.role === 'Admin') && (
                           <button 
                             onClick={() => handleDeleteBug(selectedBug)}
                             className="p-2 bg-white rounded-full text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors shadow-sm"
                             title="Delete Bug"
                           >
                              <Trash2 size={18} />
                           </button>
                        )}

                        {selectedBug.createdBy && selectedBug.createdBy._id === user._id && !isEditingBug && (
                           <button 
                             onClick={() => setIsEditingBug(true)}
                             className="p-2 bg-white rounded-full text-[#A88B6E] hover:text-[#5C4A3D] hover:bg-gray-100 transition-colors shadow-sm"
                             title="Edit Bug"
                           >
                              <Edit2 size={18} />
                           </button>
                        )}
                    </div>

                    <div className="flex justify-between items-start mb-4 md:mb-6 pr-36 md:pr-24 relative">
                        {isEditingBug ? (
                            <select 
                                value={editBugData.priority} onChange={e => setEditBugData({...editBugData, priority: e.target.value})}
                                className={`px-3 py-1 md:px-4 md:py-2 bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} text-xs font-bold uppercase`}
                            >
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                                <option value="Critical">Critical</option>
                            </select>
                        ) : (
                            <span className={`text-[10px] md:text-xs font-bold px-2 py-1 md:px-3 rounded-full uppercase tracking-wider ${selectedBug.priority === 'Critical' ? 'bg-red-100 text-red-600' : 'bg-gray-200 text-gray-700'}`}>
                                {selectedBug.priority} Priority
                            </span>
                        )}
                        <span className={`text-xs md:text-sm font-bold ${theme.textLight}`}>{selectedBug.status}</span>
                    </div>

                    {!isEditingBug && selectedBug.tags && selectedBug.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 md:gap-2 mb-3 md:mb-4">
                            {selectedBug.tags.map((tag, idx) => (
                                <span key={idx} className="text-[10px] md:text-xs font-bold px-2 py-1 bg-purple-100 text-purple-600 rounded-md uppercase tracking-wider">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    )}
                    
                    {isEditingBug ? (
                        <input 
                            type="text" 
                            value={editBugData.title} onChange={e => setEditBugData({...editBugData, title: e.target.value})}
                            className={`w-full text-xl md:text-2xl font-bold px-3 py-2 md:px-4 md:py-3 bg-white border-2 ${theme.inputBorder} rounded-xl md:rounded-2xl focus:outline-none focus:border-[#F4B976] ${theme.textDark} mb-3 md:mb-4`}
                        />
                    ) : (
                        <div className="group relative pr-8 md:pr-10 mb-3 md:mb-4">
                            <h2 className={`text-xl md:text-3xl font-bold ${theme.textDark}`}>{selectedBug.title}</h2>
                            <button 
                                onClick={() => copyBugId(selectedBug._id)}
                                className="absolute top-1/2 -translate-y-1/2 -right-2 opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-gray-600 transition-opacity bg-gray-100 rounded-md flex items-center gap-1 text-[10px] md:text-xs font-bold"
                                title="Copy Bug ID"
                            >
                                {bugIdCopied ? <Check size={14} className="text-green-500" /> : <><Hash size={14}/> ID</>}
                            </button>
                        </div>
                    )}
                    
                    <div className="mb-4 flex flex-col md:flex-row md:items-center justify-between gap-2">
                         {selectedBug.createdBy && (
                             <div className="flex items-center gap-2 text-[#A88B6E] bg-white w-fit px-3 py-1.5 rounded-full shadow-sm border border-[#E5D4C3]">
                                <UserIcon size={12} className="md:w-3.5 md:h-3.5" />
                                <span className="text-[10px] md:text-xs font-bold tracking-wider">Reported by {selectedBug.createdBy.name}</span>
                             </div>
                          )}
                          <span className="text-[10px] md:text-xs font-bold text-gray-400 flex items-center gap-1"><Clock size={12} /> {timeAgo(selectedBug.createdAt)}</span>
                    </div>

                    <div className="mb-4 flex items-center justify-between gap-3 bg-white/80 px-3.5 py-2 rounded-2xl border border-[#E5D4C3]">
                      <label
                        htmlFor="expanded-bug-assignee"
                        className={`text-[10px] md:text-xs font-bold uppercase tracking-wider ${theme.textLight} shrink-0`}
                      >
                        Assigned To
                      </label>
                      {user.role === 'Admin' || !selectedBug.assignedTo || selectedBug.assignedTo._id === user._id ? (
                        <select
                          id="expanded-bug-assignee"
                          value={
                            isEditingBug
                              ? editBugData.assignedTo
                              : selectedBug.assignedTo?._id || ''
                          }
                          onChange={(e) => {
                            if (isEditingBug) {
                              setEditBugData({ ...editBugData, assignedTo: e.target.value });
                            } else {
                              handleAssignBug(selectedBug._id, e.target.value);
                            }
                          }}
                          className={`px-3 py-1.5 bg-[#FDF8EE] border border-[#E5D4C3] rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark} text-xs font-bold cursor-pointer max-w-[220px]`}
                        >
                          <option value="">Unassigned</option>
                          {user.role === 'Admin' ? (
                            members.map((member) => (
                              <option key={member._id} value={member._id}>
                                {member.name}{member._id === user._id ? ' (You)' : ''}
                              </option>
                            ))
                          ) : (
                            <option value={user._id}>Me ({user.name})</option>
                          )}
                        </select>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF8EE] border border-[#E5D4C3] text-[#5C4A3D] text-xs font-bold">
                          <span className="w-5 h-5 rounded-full bg-[#F4B976] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                            {getInitials(selectedBug.assignedTo.name)}
                          </span>
                          <span>{selectedBug.assignedTo.name}</span>
                        </div>
                      )}
                    </div>

                    <div className="mb-4 md:mb-6 flex-grow">
                        <div className="flex items-center justify-between gap-2 mb-1.5 md:mb-2">
                          <h3 className={`text-[10px] md:text-sm font-bold ${theme.textLight} uppercase tracking-wider`}>Description</h3>
                          {!isEditingBug && selectedBug.description?.trim() && (
                            <button
                              type="button"
                              onClick={handleSummarizeBug}
                              disabled={isSummarizing}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[10px] md:text-xs font-bold transition-colors disabled:opacity-60"
                            >
                              {isSummarizing ? (
                                <>
                                  <CircleDashed size={12} className="animate-spin" />
                                  <span>Summarizing...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles size={12} />
                                  <span>Summarize</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {!isEditingBug && summaryError && (
                          <p className="text-xs font-bold text-red-500 mb-2">{summaryError}</p>
                        )}

                        {!isEditingBug && bugSummary && (
                          <div className="mb-3 p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 shadow-sm">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="inline-flex items-center gap-1.5 text-[10px] md:text-xs font-bold uppercase tracking-wider text-purple-700">
                                <Sparkles size={12} />
                                <span>AI Summary</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setBugSummary('')}
                                aria-label="Dismiss summary"
                                title="Dismiss"
                                className="p-1 rounded-full text-[#A88B6E] hover:text-[#5C4A3D] hover:bg-white/80 transition-colors"
                              >
                                <X size={14} />
                              </button>
                            </div>
                            <p className={`text-xs md:text-sm ${theme.textDark} leading-relaxed`}>
                              {bugSummary}
                            </p>
                          </div>
                        )}

                        {isEditingBug ? (
                            <textarea 
                                rows="3"
                                onInput={handleTextareaInput}
                                value={editBugData.description} onChange={e => setEditBugData({...editBugData, description: e.target.value})}
                                className={`w-full px-3 py-2 md:px-4 md:py-3 bg-white border-2 ${theme.inputBorder} rounded-xl md:rounded-2xl focus:outline-none focus:border-[#F4B976] ${theme.textDark} text-sm md:text-base resize-none overflow-hidden`}
                            ></textarea>
                        ) : (
                            <p className={`text-sm md:text-base ${theme.textDark} whitespace-pre-wrap`}>{selectedBug.description}</p>
                        )}
                        
                        {!isEditingBug && selectedBug.imageUrl && (
                             <div className="mt-6 border-2 border-[#E5D4C3] rounded-2xl overflow-hidden shadow-sm">
                                 <div className="bg-[#E5D4C3]/30 px-3 py-2 border-b border-[#E5D4C3] flex items-center gap-2">
                                    <ImageIcon size={14} className={theme.textLight} />
                                    <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.textLight}`}>Attached Screenshot</span>
                                 </div>
                                 <a href={selectedBug.imageUrl} target="_blank" rel="noreferrer">
                                    <img src={selectedBug.imageUrl} alt="Bug screenshot" className="w-full h-auto object-cover hover:opacity-90 transition-opacity cursor-zoom-in" />
                                 </a>
                             </div>
                        )}
                        
                        {/* NEW: Comments Section */}
                        {!isEditingBug && (
                            <div className="mt-6 md:mt-8 border-t border-[#E5D4C3] pt-4 md:pt-6">
                                <h3 className={`text-[10px] md:text-sm font-bold ${theme.textLight} mb-3 md:mb-4 uppercase tracking-wider flex items-center gap-2`}>
                                    <MessageSquare size={16} /> Activity & Comments
                                </h3>
                                
                                <div className="space-y-3 mb-4 max-h-48 overflow-y-auto pr-2">
                                    {selectedBug.comments?.length > 0 ? (
                                        selectedBug.comments.map(comment => (
                                            <div key={comment._id} className="bg-white/80 p-3 md:p-4 rounded-xl md:rounded-2xl border border-[#E5D4C3]">
                                                <div className="flex justify-between items-start mb-1.5">
                                                    <span className="text-[10px] md:text-xs font-bold text-[#5C4A3D] flex items-center gap-1.5">
                                                        <UserIcon size={12} className="text-[#A88B6E]"/> {comment.createdBy?.name || 'Unknown User'}
                                                    </span>
                                                    <span className="text-[9px] md:text-[10px] font-bold text-gray-400">{timeAgo(comment.createdAt)}</span>
                                                </div>
                                                <p className="text-xs md:text-sm text-gray-700 whitespace-pre-wrap">{comment.text}</p>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="text-xs md:text-sm text-gray-400 italic text-center py-4">No comments yet. Start the discussion!</p>
                                    )}
                                </div>
                                
                                <form onSubmit={handleAddComment} className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={newComment} 
                                        onChange={(e) => setNewComment(e.target.value)}
                                        placeholder="Add a comment..." 
                                        className={`flex-grow px-3 py-2 md:px-4 md:py-2.5 text-xs md:text-sm bg-white border-2 ${theme.inputBorder} rounded-full focus:outline-none focus:border-[#F4B976] ${theme.textDark}`}
                                    />
                                    <button 
                                        type="submit" 
                                        disabled={!newComment.trim() || isSubmittingComment}
                                        className={`px-4 py-2 md:px-5 md:py-2.5 rounded-full ${theme.primary} ${theme.primaryHover} text-white text-xs md:text-sm font-bold transition-all shadow-md disabled:opacity-50 active:scale-95`}
                                    >
                                        Post
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>

                    <div className="mt-auto flex gap-3 md:gap-4 pt-4 md:pt-6 border-t border-[#E5D4C3]">
                        {isEditingBug ? (
                            <>
                                <button onClick={() => setIsEditingBug(false)} className="flex-1 py-2.5 md:py-3 text-sm md:text-base rounded-full bg-white text-[#A88B6E] font-bold border-2 border-[#E5D4C3] hover:bg-gray-50 transition-colors flex items-center justify-center gap-2">
                                    <X size={16} className="md:w-[18px] md:h-[18px]" /> Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveEdit}
                                    disabled={isSavingEdit}
                                    className={`flex-1 py-2.5 md:py-3 text-sm md:text-base rounded-full ${theme.primary} ${theme.primaryHover} text-white font-bold transition-all shadow-md active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2`}
                                >
                                    {isSavingEdit ? (
                                      <>
                                        <Loader2 size={16} className="animate-spin md:w-[18px] md:h-[18px]" />
                                        <span>Saving...</span>
                                      </>
                                    ) : (
                                      <>
                                        <Save size={16} className="md:w-[18px] md:h-[18px]" />
                                        <span>Save</span>
                                      </>
                                    )}
                                </button>
                            </>
                        ) : (
                            <>
                                {selectedBug.status === 'To Do' && (
                                     <button onClick={() => handleUpdateStatus(selectedBug._id, 'In Progress', null)} className="flex-1 py-2.5 md:py-3 text-sm md:text-base rounded-full bg-white text-blue-500 font-bold border-2 border-blue-200 hover:bg-blue-50 transition-colors flex items-center justify-center gap-2 shadow-sm">
                                        Start Working
                                     </button>
                                )}
                                 {selectedBug.status === 'In Progress' && (
                                     <button onClick={() => handleUpdateStatus(selectedBug._id, 'Squashed', null)} className="flex-1 py-2.5 md:py-3 text-sm md:text-base rounded-full bg-green-500 text-white font-bold shadow-md hover:bg-green-600 transition-colors flex items-center justify-center gap-2">
                                        <Check size={16} className="md:w-[18px] md:h-[18px]" /> Squash
                                     </button>
                                )}
                                <button onClick={closeExpandedBug} className={`px-5 md:px-6 py-2.5 md:py-3 text-sm md:text-base rounded-full bg-white ${theme.textLight} font-bold border-2 ${theme.inputBorder} hover:bg-gray-50 transition-colors shadow-sm`}>
                                    Close
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Right Side: AI Assistant Tabs */}
                <div className="w-full md:w-1/2 h-1/2 md:h-auto flex-1 flex flex-col bg-white/50 overflow-hidden border-t md:border-t-0 border-[#E5D4C3]">
                    
                    <div className="flex items-center border-b border-[#E5D4C3] bg-white shrink-0">
                        <button 
                            onClick={() => setAiTab('solution')}
                            className={`flex-1 py-3 md:py-4 text-[10px] md:text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 md:gap-2 transition-colors ${aiTab === 'solution' ? 'text-purple-600 border-b-2 border-purple-600 bg-purple-50/50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
                        >
                            <Bot size={16} className="md:w-[18px] md:h-[18px]" /> In-App AI
                        </button>
                        <button 
                            onClick={() => setAiTab('prompt')}
                            className={`flex-1 py-3 md:py-4 text-[10px] md:text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 md:gap-2 transition-colors ${aiTab === 'prompt' ? 'text-purple-600 border-b-2 border-purple-600 bg-purple-50/50' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'}`}
                        >
                            <Copy size={16} className="md:w-[18px] md:h-[18px]" /> Prompt
                        </button>
                        <div className="hidden md:flex items-center pr-3 pl-1">
                          <button
                            type="button"
                            onClick={closeExpandedBug}
                            aria-label="Close modal"
                            title="Close"
                            className="p-2 rounded-full text-[#A88B6E] hover:text-[#5C4A3D] hover:bg-[#FDF8EE] transition-colors"
                          >
                            <X size={18} />
                          </button>
                        </div>
                    </div>

                    <div className="p-5 md:p-8 overflow-y-auto flex-grow">
                        {aiTab === 'solution' && (
                            <div className="animate-in fade-in h-full flex flex-col">
                                <p className={`text-xs md:text-sm ${theme.textDark} mb-4 md:mb-6`}>
                                    Ask the AI to instantly analyze this bug and suggest a fix directly in your dashboard.
                                </p>
                                
                                {!aiSolution && !isAiLoading ? (
                                    <button 
                                        onClick={handleAskAI}
                                        className="w-full py-3 md:py-4 rounded-xl md:rounded-2xl bg-purple-100 text-purple-700 font-bold border-2 border-purple-200 hover:bg-purple-200 transition-colors flex items-center justify-center gap-2 shadow-sm text-sm md:text-base"
                                    >
                                        <Sparkles size={18} className="md:w-[20px] md:h-[20px]"/> Ask AI
                                    </button>
                                ) : isAiLoading ? (
                                    <div className="flex-grow flex flex-col items-center justify-center text-purple-500 opacity-70">
                                        <Bot size={36} className="mb-3 md:mb-4 animate-bounce md:w-[48px] md:h-[48px]" />
                                        <p className="font-bold tracking-widest uppercase text-[10px] md:text-sm animate-pulse">Analyzing...</p>
                                    </div>
                                ) : (
                                    <div className="flex-grow flex flex-col">
                                        <h3 className="text-xs md:text-sm font-bold text-purple-600 mb-2 md:mb-3 uppercase tracking-wider flex items-center gap-1.5 md:gap-2">
                                            <Sparkles size={14} className="md:w-[16px] md:h-[16px]"/> AI Suggestion
                                        </h3>
                                        <div className="flex-grow p-4 md:p-5 bg-white border-2 border-purple-200 rounded-xl md:rounded-2xl text-xs md:text-sm text-gray-700 overflow-y-auto whitespace-pre-wrap leading-relaxed shadow-inner">
                                            {formatAIResponse(aiSolution)}
                                        </div>
                                        <div className="mt-3 md:mt-4 flex flex-wrap items-center justify-between gap-2">
                                          <button
                                              type="button"
                                              onClick={handleSaveAiFixToComments}
                                              disabled={isSavingAiComment || aiSavedToComments}
                                              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-sm ${
                                                aiSavedToComments
                                                  ? 'bg-green-50 text-green-700 border border-green-200 cursor-default'
                                                  : 'bg-[#F4B976] hover:bg-[#EAA962] text-white active:scale-95 disabled:opacity-60'
                                              }`}
                                          >
                                              {aiSavedToComments ? (
                                                <>
                                                  <Check size={14} />
                                                  <span>Saved to Comments</span>
                                                </>
                                              ) : isSavingAiComment ? (
                                                <>
                                                  <CircleDashed size={14} className="animate-spin" />
                                                  <span>Saving...</span>
                                                </>
                                              ) : (
                                                <>
                                                  <MessageSquarePlus size={14} />
                                                  <span>Save Fix to Comments</span>
                                                </>
                                              )}
                                          </button>
                                          <button 
                                              type="button"
                                              onClick={() => {
                                                setAiSolution('');
                                                setAiSavedToComments(false);
                                              }}
                                              className="text-[10px] md:text-xs font-bold text-gray-400 hover:text-gray-600 uppercase tracking-wider px-2 py-1"
                                          >
                                              Clear Response
                                          </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {aiTab === 'prompt' && (
                            <div className="animate-in fade-in h-full flex flex-col">
                                <p className={`text-xs md:text-sm ${theme.textDark} mb-4 md:mb-6`}>
                                    Generate an optimized prompt tailored to this specific bug, then paste it into your favorite tool.
                                </p>

                                {!generatedPrompt ? (
                                    <button 
                                        onClick={generatePrompt}
                                        className="w-full py-3 md:py-4 rounded-xl md:rounded-2xl bg-white text-gray-700 font-bold border-2 border-gray-200 hover:bg-gray-50 transition-colors flex items-center justify-center gap-2 shadow-sm text-sm md:text-base"
                                    >
                                        <Copy size={18} className="md:w-[20px] md:h-[20px]"/> Generate Prompt
                                    </button>
                                ) : (
                                    <div className="flex-grow flex flex-col">
                                        <div className="relative flex-grow flex flex-col">
                                            <textarea 
                                                readOnly
                                                value={generatedPrompt}
                                                className={`flex-grow w-full p-4 md:p-5 bg-white border-2 border-gray-200 rounded-xl md:rounded-2xl text-xs md:text-sm font-mono text-gray-600 resize-none focus:outline-none shadow-inner`}
                                            />
                                            <button 
                                                onClick={copyPrompt}
                                                className="absolute top-2 right-2 md:top-4 md:right-4 p-1.5 md:p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors shadow-sm"
                                                title="Copy Prompt"
                                            >
                                                {promptCopied ? <Check size={16} /> : <Copy size={16} />}
                                            </button>
                                        </div>
                                        
                                        <div className="mt-4 md:mt-6">
                                            <p className={`text-[10px] md:text-sm font-bold ${theme.textLight} mb-2 md:mb-3 uppercase tracking-wider`}>Try it here:</p>
                                            <div className="grid grid-cols-3 gap-2 md:gap-3">
                                              {EXTERNAL_AI_PROVIDERS.map((provider) => {
                                                const ProviderIcon = provider.icon;
                                                const isLaunching = launchedProvider === provider.name;
                                                return (
                                                  <button
                                                    key={provider.name}
                                                    type="button"
                                                    onClick={() => handleLaunchExternalAI(provider.url, provider.name)}
                                                    className={`py-2 md:py-3 px-2 bg-white border-2 border-gray-200 rounded-lg md:rounded-xl flex items-center justify-center gap-1.5 text-[10px] md:text-sm font-bold text-gray-700 ${provider.hoverClass} transition-colors shadow-sm cursor-pointer`}
                                                  >
                                                    {isLaunching ? (
                                                      <>
                                                        <Check size={14} className="md:w-[16px] md:h-[16px] shrink-0 text-green-600" />
                                                        <span className="truncate">Copied! Opening...</span>
                                                      </>
                                                    ) : (
                                                      <>
                                                        <ProviderIcon size={14} className="md:w-[16px] md:h-[16px] shrink-0" />
                                                        <span>{provider.name}</span>
                                                      </>
                                                    )}
                                                  </button>
                                                );
                                              })}
                                            </div>
                                            {launchedProvider && (
                                              <p className="mt-2 text-[11px] font-bold text-[#A88B6E] text-center">
                                                Prompt copied — just press Ctrl+V to paste!
                                              </p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
      )}

      <TeamModal
        isOpen={isTeamModalOpen}
        onClose={() => setIsTeamModalOpen(false)}
        workspace={workspaceInfo}
        members={members}
        currentUser={user}
        onInviteCodeUpdated={handleInviteCodeUpdated}
        onMemberRemoved={handleMemberRemoved}
        onWorkspaceAccessRevoked={handleLogout}
        onToast={addToast}
      />

      <ConfirmModal
        isOpen={Boolean(bugToDelete)}
        title="Delete Bug?"
        message={
          bugToDelete
            ? `Are you sure you want to permanently delete "${bugToDelete.title}"? This action cannot be undone.`
            : ''
        }
        confirmText="Delete Bug"
        variant="danger"
        onConfirm={confirmDeleteBug}
        onCancel={() => setBugToDelete(null)}
      />

      {confettiKey > 0 && (
        <SquashConfetti key={confettiKey} onComplete={() => setConfettiKey(0)} />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
