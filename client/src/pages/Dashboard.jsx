import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Disc, LogOut, Plus, Bug as BugIcon, CheckCircle2, Copy, Check, ArrowRight, MessageSquare, MessageSquarePlus, Bot, Terminal, Code2, AlignLeft, Layers, Compass, User as UserIcon, Edit2, Save, X, Search, Filter, Clock, Hash, Trash2, Image as ImageIcon, Upload, Users, ArrowUpDown, UserCheck, AlertTriangle, Loader2, RotateCcw, FolderKanban, Plug, Globe, FolderGit2, ExternalLink, Radio } from 'lucide-react';
import { API_BASE_URL, getAuthHeaders } from '../config/api';
import TeamModal from '../components/TeamModal';
import ToastContainer from '../components/ToastContainer';
import ConfirmModal from '../components/ConfirmModal';
import SquashConfetti from '../components/SquashConfetti';
import ProjectModal from '../components/ProjectModal';
import ConnectProjectModal from '../components/ConnectProjectModal';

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
    iconClass: 'text-emerald-600',
  },
  {
    name: 'Gemini',
    url: 'https://gemini.google.com/',
    icon: Compass,
    iconClass: 'text-blue-600',
  },
  {
    name: 'Claude',
    url: 'https://claude.ai/new',
    icon: Bot,
    iconClass: 'text-orange-600',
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

const getBugProjectId = (bug) => {
  if (!bug?.projectId) return '';
  return typeof bug.projectId === 'object' ? bug.projectId._id : bug.projectId;
};

const resolveBugProject = (bug, projectsList) => {
  if (!bug?.projectId) return null;
  if (typeof bug.projectId === 'object' && bug.projectId.name) {
    return bug.projectId;
  }
  const targetId = getBugProjectId(bug);
  return projectsList.find((project) => project._id === targetId) || null;
};

const PRIORITY_BADGE_STYLES = {
  Critical: 'bg-red-50 text-red-700 border border-red-200/80',
  High: 'bg-amber-50 text-amber-700 border border-amber-200/80',
  Medium: 'bg-[#F4F1EA] text-[#57534E] border border-[#E8E3D9]',
  Low: 'bg-[#F9F7F3] text-[#8C8982] border border-[#E8E3D9]',
};

const STATUS_BADGE_STYLES = {
  'To Do': 'bg-[#F4F1EA] text-[#57534E] border border-[#E8E3D9]',
  'In Progress': 'bg-[#FDF6E9] text-[#9A6B22] border border-[#EED9B3]',
  Squashed: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
};

const BugAssigneePill = ({ assignee }) => (
  <span
    className="inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-[#F4F1EA] border border-[#E8E3D9] text-[#1A1918] text-[11px] font-medium max-w-[115px]"
    title={`Assigned to ${assignee.name}`}
  >
    <span className="w-4 h-4 rounded-full bg-[#1A1918] text-white flex items-center justify-center text-[9px] font-semibold shrink-0">
      {getInitials(assignee.name)}
    </span>
    <span className="truncate">{assignee.name}</span>
  </span>
);

const BugCardTags = ({ tags, isTagging, wrapperClassName = '' }) => {
  if (tags && tags.length > 0) {
    return (
      <div className={`flex flex-wrap gap-1.5 mb-2.5 ${wrapperClassName}`.trim()}>
        {tags.map((tag, idx) => (
          <span
            key={idx}
            className="text-[10px] font-medium px-2 py-0.5 bg-[#F4F1EA] text-[#57534E] border border-[#E8E3D9]/70 rounded-md"
          >
            {tag}
          </span>
        ))}
      </div>
    );
  }

  if (isTagging) {
    return (
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 bg-[#FDF6E9] text-[#9A6B22] border border-[#EED9B3] rounded-md animate-pulse">
          <Terminal size={10} />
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
      <div className="flex-grow flex flex-col items-center justify-center text-center p-6 rounded-2xl bg-white/70 border border-dashed border-[#D6D0C4] min-h-[180px]">
        <div className="w-11 h-11 mb-2.5 rounded-full bg-[#F4F1EA] border border-[#E8E3D9] flex items-center justify-center">
          <Search size={18} className="text-[#78756E]" />
        </div>
        <p className="text-sm font-semibold text-[#1A1918] mb-1">No matching bugs</p>
        <button
          type="button"
          onClick={onClearFilters}
          className="text-xs font-semibold text-[#1A1918] underline decoration-[#DFA142] decoration-2 underline-offset-4 hover:text-[#78756E] transition-colors cursor-pointer"
        >
          Clear filters
        </button>
      </div>
    );
  }

  return (
    <div className="flex-grow flex flex-col items-center justify-center text-center p-6 rounded-2xl bg-white/70 border border-dashed border-[#D6D0C4] min-h-[180px]">
      <div className="w-11 h-11 mb-2.5 rounded-full bg-[#F4F1EA] border border-[#E8E3D9] flex items-center justify-center">
        <Icon size={18} className="text-[#8C8982]" />
      </div>
      <p className="text-xs sm:text-sm font-medium text-[#78756E]">{message}</p>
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
  const [editBugData, setEditBugData] = useState({ title: '', description: '', priority: '', assignedTo: '', projectId: '', pageUrl: '' });
  const [bugIdCopied, setBugIdCopied] = useState(false);

  const [members, setMembers] = useState([]);
  const [workspaceInfo, setWorkspaceInfo] = useState(null);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [connectingProject, setConnectingProject] = useState(null);
  
  // NEW: Comment States
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  
  const [aiTab, setAiTab] = useState('solution');
  const [mobileModalTab, setMobileModalTab] = useState('details');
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
  
  const [newBug, setNewBug] = useState({ title: '', description: '', priority: 'Medium', assignedTo: '', projectId: '', pageUrl: '' });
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
  const [mobileActiveColumn, setMobileActiveColumn] = useState('To Do');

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
        setIsProjectModalOpen(false);
        setConnectingProject(null);
        setSelectedProjectId('all');
        await Promise.all([fetchBugs(), fetchMembers(), fetchProjects()]);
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
      fetchProjects();
    }
  }, [navigate]);

  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/projects`, {
        headers: getAuthHeaders(),
      });
      if (await handleWorkspaceRemovalIfForbidden(response)) return;
      if (response.ok) {
        const data = await response.json();
        setProjects(data);
        setSelectedProjectId((prev) =>
          prev === 'all' || data.some((project) => project._id === prev) ? prev : 'all'
        );
        setConnectingProject((prev) =>
          prev ? data.find((project) => project._id === prev._id) || null : null
        );
      }
    } catch (error) {
      console.error('Failed to fetch projects', error);
    }
  };

  const handleProjectCreated = (createdProject) => {
    setProjects((prev) => [...prev, createdProject]);
    setSelectedProjectId(createdProject._id);
  };

  const handleProjectUpdated = (updatedProject) => {
    setProjects((prev) =>
      prev.map((project) => (project._id === updatedProject._id ? updatedProject : project))
    );
    setConnectingProject((prev) =>
      prev && prev._id === updatedProject._id ? updatedProject : prev
    );
    const projectSummary = {
      _id: updatedProject._id,
      name: updatedProject.name,
      key: updatedProject.key,
      liveUrl: updatedProject.liveUrl,
      repoUrl: updatedProject.repoUrl,
    };
    setBugs((prev) =>
      prev.map((bug) =>
        getBugProjectId(bug) === updatedProject._id ? { ...bug, projectId: projectSummary } : bug
      )
    );
    setSelectedBug((prev) =>
      prev && getBugProjectId(prev) === updatedProject._id
        ? { ...prev, projectId: projectSummary }
        : prev
    );
  };

  const handleProjectDeleted = (deletedProjectId) => {
    setProjects((prev) => prev.filter((project) => project._id !== deletedProjectId));
    setSelectedProjectId((prev) => (prev === deletedProjectId ? 'all' : prev));
    setConnectingProject(null);
    setBugs((prev) =>
      prev.map((bug) =>
        getBugProjectId(bug) === deletedProjectId ? { ...bug, projectId: null } : bug
      )
    );
    setSelectedBug((prev) =>
      prev && getBugProjectId(prev) === deletedProjectId ? { ...prev, projectId: null } : prev
    );
  };

  const handleTestBugCaptured = (capturedBug) => {
    setBugs((prev) => [
      capturedBug,
      ...prev.filter((bug) => bug._id !== capturedBug._id),
    ]);

    setSelectedBug((prev) =>
      prev && prev._id === capturedBug._id ? capturedBug : prev
    );

    if (!capturedBug.grouped) {
      setTaggingBugIds((prev) =>
        prev.includes(capturedBug._id) ? prev : [...prev, capturedBug._id]
      );
      scheduleTagSyncCheck(capturedBug._id, 3000, false);
    }

    if (capturedBug.reopened) {
      addToast(
        `Regression detected! Reopened squashed bug in To Do (×${capturedBug.occurrences} hits).`,
        'error'
      );
    } else if (capturedBug.grouped) {
      addToast(
        `Grouped into existing bug (×${capturedBug.occurrences} hits) — no duplicate card created!`,
        'info'
      );
    } else {
      addToast(
        `Live crash captured into ${capturedBug.projectId?.name || 'project'}!`,
        'success'
      );
    }
  };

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

  const resetDuplicateCheck = useCallback(() => {
      setDuplicates([]);
      setHasCheckedDuplicates(false);
      setDuplicateCheckError('');
  }, []);

  const openNewBugModal = () => {
      resetDuplicateCheck();
      setNewBug((prev) => ({
        ...prev,
        projectId: selectedProjectId !== 'all' ? selectedProjectId : '',
      }));
      setIsNewBugModalOpen(true);
  };

  const closeNewBugModal = useCallback(() => {
      setIsNewBugModalOpen(false);
      resetDuplicateCheck();
  }, [resetDuplicateCheck]);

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
            projectId: newBug.projectId || null,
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
        setNewBug({
          title: '',
          description: '',
          priority: 'Medium',
          assignedTo: '',
          projectId: selectedProjectId !== 'all' ? selectedProjectId : '',
          pageUrl: '',
        });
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
    setBugs((prev) =>
      prev.map((bug) =>
        bug._id === bugId
          ? {
              ...bug,
              status: newStatus,
              ...(newStatus === 'Squashed' ? { isRegression: false } : {}),
            }
          : bug
      )
    );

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
          projectId: editBugData.projectId || null,
          pageUrl: editBugData.pageUrl || '',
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
      setMobileModalTab('details');
      setIsEditingBug(false);
      setAiSavedToComments(false);
      setIsSavingAiComment(false);
      setBugSummary('');
      setIsSummarizing(false);
      setSummaryError('');
  }, []);

  useEffect(() => {
      if (!isNewBugModalOpen) return undefined;
      const handleKeyDown = (e) => {
          if (e.key === 'Escape') {
              closeNewBugModal();
          }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNewBugModalOpen, closeNewBugModal]);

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
      setMobileModalTab('details');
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
        projectId: getBugProjectId(bug),
        pageUrl: bug.pageUrl || '',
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

  const activeProject =
    selectedProjectId === 'all'
      ? null
      : projects.find((project) => project._id === selectedProjectId) || null;

  const projectScopedBugs =
    selectedProjectId === 'all'
      ? bugs
      : bugs.filter((bug) => getBugProjectId(bug) === selectedProjectId);

  const allTags = Array.from(new Set(projectScopedBugs.flatMap(bug => bug.tags || []))).sort();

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

  const filteredBugs = projectScopedBugs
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

  const totalBugsCount = projectScopedBugs.length;
  const inProgressCount = projectScopedBugs.filter((b) => b.status === 'In Progress').length;
  const criticalOpenCount = projectScopedBugs.filter(
    (b) => b.priority === 'Critical' && b.status !== 'Squashed'
  ).length;
  const squashedCount = projectScopedBugs.filter((b) => b.status === 'Squashed').length;
  const squashRate =
    totalBugsCount > 0 ? Math.round((squashedCount / totalBugsCount) * 100) : 0;

  const kanbanColumns = [
    {
      status: 'To Do',
      bugs: todoBugs,
      dotClass: 'bg-[#8C8982]',
      emptyIcon: CheckCircle2,
      emptyMessage: 'All clear! No bugs waiting.',
      skeletonCount: 2,
      quickAction: { nextStatus: 'In Progress', label: 'In Progress' },
      isSquashed: false,
    },
    {
      status: 'In Progress',
      bugs: inProgressBugs,
      dotClass: 'bg-[#DFA142]',
      emptyIcon: BugIcon,
      emptyMessage: 'Nothing in progress right now.',
      skeletonCount: 1,
      quickAction: { nextStatus: 'Squashed', label: 'Squash' },
      isSquashed: false,
    },
    {
      status: 'Squashed',
      bugs: squashedBugs,
      dotClass: 'bg-[#16A34A]',
      emptyIcon: CheckCircle2,
      emptyMessage: 'No squashed bugs yet — time to squash one!',
      skeletonCount: 1,
      quickAction: null,
      isSquashed: true,
    },
  ];

  const SkeletonCard = () => (
    <div className="bg-white p-4 rounded-2xl border border-[#E8E3D9] shadow-[0_1px_2px_rgba(26,25,24,0.03)] animate-pulse flex flex-col h-32">
      <div className="flex justify-between items-start mb-3">
        <div className="h-5 bg-[#EFECE4] rounded-full w-16" />
        <div className="h-3.5 bg-[#EFECE4] rounded w-12" />
      </div>
      <div className="h-4 bg-[#EFECE4] rounded w-3/4 mb-2" />
      <div className="h-4 bg-[#EFECE4] rounded w-1/2" />
      <div className="mt-auto flex items-center justify-between pt-3 border-t border-[#F4F1EA]">
        <div className="h-3.5 bg-[#EFECE4] rounded w-20" />
        <div className="h-4 bg-[#EFECE4] rounded-full w-14" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F1EA] text-[#1A1918] font-sans relative">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <nav className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1A1918] text-[#DFA142] flex items-center justify-center shrink-0">
              <Disc size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#1A1918] leading-none">
                Squash Bugs
              </h1>
              {user?.organizationName && (
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#78756E] truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] shrink-0" />
                  <span className="truncate">{user.organizationName}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {user?.role === 'Admin' && user?.inviteCode && (
              <div className="hidden sm:flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-[#E8E3D9] shadow-[0_1px_2px_rgba(26,25,24,0.03)]">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982]">
                  Invite
                </span>
                <span className="font-mono text-xs font-semibold text-[#1A1918] tracking-widest">
                  {user.inviteCode}
                </span>
                <button
                  type="button"
                  onClick={copyInviteCode}
                  aria-label="Copy invite code"
                  className={`p-1 rounded-full hover:bg-[#F4F1EA] transition-colors cursor-pointer ${
                    copied ? 'text-[#16A34A]' : 'text-[#78756E] hover:text-[#1A1918]'
                  }`}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsTeamModalOpen(true)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 rounded-full bg-white border border-[#E8E3D9] hover:border-[#1A1918]/30 text-[#1A1918] text-xs sm:text-sm font-medium shadow-[0_1px_2px_rgba(26,25,24,0.03)] transition-colors cursor-pointer"
            >
              <Users size={15} className="text-[#78756E]" />
              <span>Team</span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#F4F1EA] text-[#57534E] text-[11px] font-semibold tabular-nums">
                {members.length}
              </span>
            </button>

            <div className="hidden md:inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-white border border-[#E8E3D9]">
              <span className="w-6 h-6 rounded-full bg-[#1A1918] text-white flex items-center justify-center text-[10px] font-semibold shrink-0">
                {getInitials(user?.name)}
              </span>
              <span className="text-xs font-medium text-[#1A1918] max-w-[120px] truncate">
                {user?.name}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full bg-white border border-[#E8E3D9] hover:border-[#1A1918]/30 hover:bg-[#F9F7F3] text-[#1A1918] text-xs sm:text-sm font-medium shadow-[0_1px_2px_rgba(26,25,24,0.03)] transition-colors cursor-pointer"
            >
              <LogOut size={15} className="text-[#78756E]" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </nav>

        {(user?.isDemo || user?.email === 'demo@squashbugs.app') && (
          <div className="mb-5 px-4 py-3 rounded-2xl bg-[#FDF6E9] border border-[#EED9B3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-[#57534E]">
              <Terminal size={16} className="text-[#DFA142] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong className="font-semibold text-[#1A1918]">Live Demo Mode</strong> — Feel free to drag cards, test AI tools, or inspect team controls.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={isResettingDemo}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#E8E3D9] hover:border-[#1A1918]/30 text-[#1A1918] text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
              >
                <RotateCcw size={13} className={isResettingDemo ? 'animate-spin' : ''} />
                <span>{isResettingDemo ? 'Resetting...' : 'Reset Demo'}</span>
              </button>
              <button
                type="button"
                onClick={handleCreateOwnWorkspace}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-xs font-semibold transition-colors active:scale-[0.98] cursor-pointer"
              >
                <span>Create Workspace</span>
              </button>
            </div>
          </div>
        )}

        {/* Project Tab Strip */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar mb-3 pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedProjectId('all')}
            className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              selectedProjectId === 'all'
                ? 'bg-[#1A1918] text-white border-[#1A1918]'
                : 'bg-white border-[#E8E3D9] text-[#57534E] hover:border-[#1A1918]/30 hover:text-[#1A1918]'
            }`}
          >
            <FolderKanban size={14} />
            <span>All Projects</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                selectedProjectId === 'all'
                  ? 'bg-white/15 text-white'
                  : 'bg-[#F4F1EA] text-[#57534E]'
              }`}
            >
              {bugs.length}
            </span>
          </button>

          {projects.map((project) => {
            const isSelected = selectedProjectId === project._id;
            const projectBugCount = bugs.filter(
              (bug) => getBugProjectId(bug) === project._id
            ).length;

            return (
              <div
                key={project._id}
                className={`shrink-0 inline-flex items-center rounded-full border transition-colors ${
                  isSelected
                    ? 'bg-[#1A1918] text-white border-[#1A1918]'
                    : 'bg-white border-[#E8E3D9] text-[#57534E] hover:border-[#1A1918]/30 hover:text-[#1A1918]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(project._id)}
                  className={`inline-flex items-center gap-1.5 ${
                    isSelected ? 'pl-3 pr-2' : 'px-3.5'
                  } py-2 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer`}
                >
                  <span
                    className={`font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-[#DFA142] text-[#1A1918]'
                        : 'bg-[#F4F1EA] text-[#1A1918]'
                    }`}
                  >
                    {project.key}
                  </span>
                  <span>{project.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                      isSelected
                        ? 'bg-white/15 text-white'
                        : 'bg-[#F4F1EA] text-[#57534E]'
                    }`}
                  >
                    {projectBugCount}
                  </span>
                </button>

                {isSelected && (
                  <button
                    type="button"
                    onClick={() => setConnectingProject(project)}
                    title={`Connect App / SDK for ${project.name}`}
                    aria-label={`Connect App / SDK for ${project.name}`}
                    className="mr-1.5 w-6 h-6 rounded-full bg-white/15 hover:bg-[#DFA142] hover:text-[#1A1918] text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Plug size={12} />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setIsProjectModalOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-dashed border-[#D6CFC2] hover:border-[#1A1918] bg-white/70 hover:bg-white text-xs sm:text-sm font-medium text-[#57534E] hover:text-[#1A1918] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus size={14} />
            <span>New Project</span>
          </button>
        </div>

        {/* Selected Project Info Bar */}
        {activeProject && (
          <div className="mb-4 px-4 py-2.5 rounded-2xl bg-white border border-[#E8E3D9] shadow-[0_1px_2px_rgba(26,25,24,0.03)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F4F1EA] border border-[#E8E3D9] text-[#1A1918]">
                {activeProject.key}
              </span>
              <span className="text-sm font-semibold text-[#1A1918] truncate">
                {activeProject.name}
              </span>
              {activeProject.liveUrl && (
                <a
                  href={activeProject.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1A1918] transition-colors"
                >
                  <Globe size={12} />
                  <span>Live App</span>
                  <ExternalLink size={11} />
                </a>
              )}
              {activeProject.repoUrl && (
                <a
                  href={activeProject.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] hover:text-[#1A1918] transition-colors"
                >
                  <FolderGit2 size={12} />
                  <span>Repo</span>
                  <ExternalLink size={11} />
                </a>
              )}
            </div>

            <button
              type="button"
              onClick={() => setConnectingProject(activeProject)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FDF6E9] hover:bg-[#F9ECD4] border border-[#EED9B3] text-[#8F6018] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plug size={13} />
              <span>Connect App / SDK</span>
            </button>
          </div>
        )}

        {/* Workspace Stats Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <div className="bg-white rounded-2xl border border-[#E8E3D9] p-4 shadow-[0_1px_2px_rgba(26,25,24,0.03)] flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982]">
                Total Bugs
              </p>
              <p className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1A1918] leading-tight mt-1 tabular-nums">
                {totalBugsCount}
              </p>
            </div>
            <div className="w-8 h-8 rounded-full bg-[#F4F1EA] text-[#78756E] flex items-center justify-center shrink-0">
              <Disc size={15} />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8E3D9] p-4 shadow-[0_1px_2px_rgba(26,25,24,0.03)] flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982]">
                In Progress
              </p>
              <p className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1A1918] leading-tight mt-1 tabular-nums">
                {inProgressCount}
              </p>
            </div>
            <div className="w-8 h-8 rounded-full bg-[#FDF6E9] text-[#9A6B22] flex items-center justify-center shrink-0">
              <BugIcon size={15} />
            </div>
          </div>

          <div
            className={`bg-white rounded-2xl border p-4 shadow-[0_1px_2px_rgba(26,25,24,0.03)] flex items-start justify-between gap-3 transition-colors ${
              criticalOpenCount > 0 ? 'border-red-200' : 'border-[#E8E3D9]'
            }`}
          >
            <div>
              <p
                className={`text-[11px] font-semibold uppercase tracking-wider ${
                  criticalOpenCount > 0 ? 'text-red-700' : 'text-[#8C8982]'
                }`}
              >
                Critical Open
              </p>
              <p
                className={`text-2xl sm:text-[28px] font-bold tracking-tight leading-tight mt-1 tabular-nums ${
                  criticalOpenCount > 0 ? 'text-red-700' : 'text-[#1A1918]'
                }`}
              >
                {criticalOpenCount}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold shrink-0 border ${
                criticalOpenCount > 0
                  ? 'bg-red-50 text-red-700 border-red-200/80'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              }`}
            >
              {criticalOpenCount > 0 ? <AlertTriangle size={12} /> : <CheckCircle2 size={12} />}
              <span className="hidden sm:inline">{criticalOpenCount > 0 ? 'Alert' : 'Clear'}</span>
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8E3D9] p-4 shadow-[0_1px_2px_rgba(26,25,24,0.03)] flex flex-col justify-between gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982]">
                  Squash Rate
                </p>
                <p className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1A1918] leading-tight mt-1 tabular-nums">
                  {squashRate}%
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold tabular-nums shrink-0">
                <CheckCircle2 size={12} />
                <span>{squashedCount}/{totalBugsCount}</span>
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#16A34A] transition-all duration-500 ease-out"
                style={{ width: `${squashRate}%` }}
              />
            </div>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1 min-w-0">
            <div className="relative w-full sm:w-64 lg:w-72 shrink-0">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Search className="text-[#8C8982]" size={16} />
              </div>
              <input
                type="text"
                placeholder="Search bugs by title, description, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E8E3D9] rounded-full focus:outline-none focus:border-[#1A1918] text-[#1A1918] placeholder-[#8C8982] text-sm transition-colors shadow-[0_1px_2px_rgba(26,25,24,0.03)]"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setAssignedToMe((prev) => !prev)}
                aria-pressed={assignedToMe}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  assignedToMe
                    ? 'bg-[#1A1918] text-white border-[#1A1918]'
                    : 'bg-white text-[#57534E] border-[#E8E3D9] hover:border-[#1A1918]/30 hover:text-[#1A1918]'
                }`}
              >
                <UserCheck size={14} />
                <span>Assigned to Me</span>
              </button>

              <div className="relative shrink-0">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Filter className="text-[#8C8982]" size={13} />
                </div>
                <select
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  aria-label="Filter by tag"
                  className="pl-8 pr-7 py-2 bg-white border border-[#E8E3D9] hover:border-[#1A1918]/30 rounded-full focus:outline-none focus:border-[#1A1918] text-[#1A1918] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  <option value="">All Tags</option>
                  {allTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative shrink-0">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Filter className="text-[#8C8982]" size={13} />
                </div>
                <select
                  value={selectedPriority}
                  onChange={(e) => setSelectedPriority(e.target.value)}
                  aria-label="Filter by priority"
                  className="pl-8 pr-7 py-2 bg-white border border-[#E8E3D9] hover:border-[#1A1918]/30 rounded-full focus:outline-none focus:border-[#1A1918] text-[#1A1918] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  <option value="">All Priorities</option>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div className="relative shrink-0">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <ArrowUpDown className="text-[#8C8982]" size={13} />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort bugs"
                  className="pl-8 pr-7 py-2 bg-white border border-[#E8E3D9] hover:border-[#1A1918]/30 rounded-full focus:outline-none focus:border-[#1A1918] text-[#1A1918] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="priority">Highest Priority</option>
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-full bg-white border border-[#E8E3D9] hover:border-[#1A1918]/30 text-[#57534E] hover:text-[#1A1918] text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <X size={13} />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={openNewBugModal}
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#DFA142] hover:bg-[#CF9235] text-[#1A1918] text-sm font-semibold transition-colors shadow-[0_1px_2px_rgba(26,25,24,0.06)] active:scale-[0.98] whitespace-nowrap cursor-pointer"
          >
            <Plus size={17} strokeWidth={2.5} />
            <span>New Bug</span>
          </button>
        </div>

        {/* Mobile Segmented Column Switcher */}
        <div
          className="lg:hidden grid grid-cols-3 p-1 bg-white border border-[#E8E3D9] rounded-full mb-4 shadow-[0_1px_2px_rgba(26,25,24,0.03)]"
          role="tablist"
          aria-label="Bug status columns"
        >
          {kanbanColumns.map((col) => {
            const isActive = mobileActiveColumn === col.status;
            return (
              <button
                key={col.status}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setMobileActiveColumn(col.status)}
                className={`py-2 px-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#1A1918] text-white'
                    : 'text-[#57534E] hover:text-[#1A1918]'
                }`}
              >
                <span className="truncate">{col.status}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F4F1EA] text-[#57534E]'
                  }`}
                >
                  {col.bugs.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Kanban Board */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5 items-stretch">
          {kanbanColumns.map((col) => (
            <div
              key={col.status}
              className={`${
                mobileActiveColumn === col.status ? 'flex' : 'hidden lg:flex'
              } flex-col gap-3 p-3.5 rounded-3xl bg-[#ECE8DF]/55 border border-[#E5E0D5]/80 lg:h-[70vh] lg:overflow-y-auto`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingBugId) handleUpdateStatus(draggingBugId, col.status, null);
              }}
            >
              <div className="flex items-center justify-between px-1.5 pt-0.5">
                <h3 className="text-sm font-semibold text-[#1A1918] tracking-tight flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${col.dotClass}`} />
                  <span>{col.status}</span>
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#E8E3D9] text-[#57534E] text-xs font-semibold tabular-nums">
                  {col.bugs.length}
                </span>
              </div>

              {isFetching ? (
                Array.from({ length: col.skeletonCount }).map((_, idx) => (
                  <SkeletonCard key={idx} />
                ))
              ) : col.bugs.length === 0 ? (
                <EmptyColumnState
                  hasActiveFilters={hasActiveFilters}
                  hasAnyBugs={projectScopedBugs.length > 0}
                  onClearFilters={clearFilters}
                  icon={col.emptyIcon}
                  message={col.emptyMessage}
                />
              ) : (
                col.bugs.map((bug) => {
                  const bugProject = resolveBugProject(bug, projects);

                  return (
                  <div
                    key={bug._id}
                    draggable
                    onDragStart={() => setDraggingBugId(bug._id)}
                    onDragEnd={() => setDraggingBugId(null)}
                    onClick={() => openExpandedBug(bug)}
                    className={`bg-white rounded-2xl p-4 border border-[#E8E3D9] shadow-[0_1px_2px_rgba(26,25,24,0.04)] hover:border-[#CBC4B5] hover:shadow-[0_4px_12px_rgba(26,25,24,0.06)] transition-all duration-150 cursor-pointer flex flex-col ${
                      draggingBugId === bug._id
                        ? 'opacity-40 scale-[0.98]'
                        : col.isSquashed
                        ? 'opacity-65 hover:opacity-100'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            PRIORITY_BADGE_STYLES[bug.priority] || PRIORITY_BADGE_STYLES.Medium
                          }`}
                        >
                          {bug.priority}
                        </span>
                        {selectedProjectId === 'all' && bugProject?.key && (
                          <span className="bg-[#1A1918]/5 text-[#1A1918] font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded">
                            {bugProject.key}
                          </span>
                        )}
                        {bug.source === 'Auto-Captured' && (
                          <span className="inline-flex items-center gap-1 bg-[#FDF6E9] border border-[#EED9B3] text-[#8F6018] text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide">
                            <Radio size={10} />
                            <span>AUTO</span>
                          </span>
                        )}
                        {bug.occurrences > 1 && (
                          <span
                            title={`Seen ${bug.occurrences} times`}
                            className="bg-[#1A1918] text-white text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded tabular-nums"
                          >
                            ×{bug.occurrences}
                          </span>
                        )}
                        {bug.isRegression && bug.status !== 'Squashed' && (
                          <span className="bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wider inline-flex items-center gap-1">
                            <RotateCcw size={10} />
                            <span>REGRESSION</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-[#8C8982] inline-flex items-center gap-1 tabular-nums shrink-0">
                        <Clock size={11} />
                        <span>{timeAgo(col.isSquashed ? bug.updatedAt : bug.createdAt)}</span>
                      </span>
                    </div>

                    <h4
                      className={`text-[15px] font-semibold leading-snug mb-2.5 ${
                        col.isSquashed ? 'line-through text-[#78756E]' : 'text-[#1A1918]'
                      }`}
                    >
                      {bug.title}
                    </h4>

                    <div className="mt-auto">
                      <BugCardTags
                        tags={bug.tags}
                        isTagging={taggingBugIds.includes(bug._id)}
                        wrapperClassName={col.isSquashed ? 'opacity-70' : ''}
                      />

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#F4F1EA]">
                        <div className="flex items-center gap-2 min-w-0">
                          {bug.assignedTo ? (
                            <BugAssigneePill assignee={bug.assignedTo} />
                          ) : bug.createdBy ? (
                            <div className="flex items-center gap-1.5 text-[#78756E] min-w-0">
                              <UserIcon size={12} className="shrink-0 text-[#8C8982]" />
                              <span className="text-[11px] font-medium truncate">
                                {bug.createdBy.name}
                              </span>
                            </div>
                          ) : bug.source === 'Auto-Captured' ? (
                            <div className="flex items-center gap-1.5 text-[#8F6018] min-w-0">
                              <Radio size={12} className="shrink-0" />
                              <span className="text-[11px] font-medium truncate">
                                SDK Auto-Capture
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 text-[#78756E] min-w-0">
                              <UserIcon size={12} className="shrink-0 text-[#8C8982]" />
                              <span className="text-[11px] font-medium truncate">
                                Workspace Member
                              </span>
                            </div>
                          )}

                          {bug.comments?.length > 0 && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#78756E] tabular-nums shrink-0"
                              title={`${bug.comments.length} comment${bug.comments.length === 1 ? '' : 's'}`}
                            >
                              <MessageSquare size={11} />
                              <span>{bug.comments.length}</span>
                            </span>
                          )}

                          {bug.imageUrl && (
                            <ImageIcon
                              size={13}
                              className="text-[#8C8982] shrink-0"
                              title="Includes screenshot"
                            />
                          )}
                        </div>

                        {col.quickAction && (
                          <button
                            type="button"
                            onClick={(e) =>
                              handleUpdateStatus(bug._id, col.quickAction.nextStatus, e)
                            }
                            title={`Move to ${col.quickAction.nextStatus}`}
                            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                              col.quickAction.nextStatus === 'Squashed'
                                ? 'bg-emerald-50 border-emerald-200/80 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-[#F4F1EA] border-[#E8E3D9] text-[#1A1918] hover:border-[#1A1918]/30 hover:bg-[#EAE5DA]'
                            }`}
                          >
                            {col.quickAction.nextStatus === 'Squashed' ? (
                              <>
                                <Check size={11} />
                                <span>{col.quickAction.label}</span>
                              </>
                            ) : (
                              <>
                                <ArrowRight size={11} />
                                <span>{col.quickAction.label}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          ))}
        </div>
      </div>

      {/* NEW BUG MODAL */}
      {isNewBugModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 p-3 sm:p-6"
          onClick={closeNewBugModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-bug-modal-title"
            className="bg-white w-full max-w-lg rounded-3xl border border-[#E8E3D9] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="bg-white px-5 sm:px-6 py-4 border-b border-[#ECE8DF] flex items-center justify-between gap-3 shrink-0">
              <h2
                id="new-bug-modal-title"
                className="text-lg sm:text-xl font-bold tracking-tight text-[#1A1918]"
              >
                Report a Bug
              </h2>
              <button
                type="button"
                onClick={closeNewBugModal}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#57534E] hover:text-[#1A1918] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateBug} className="flex flex-col flex-1 min-h-0">
              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
                <div>
                  <label
                    htmlFor="new-bug-title"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
                  >
                    Title
                  </label>
                  <input
                    id="new-bug-title"
                    type="text"
                    required
                    value={newBug.title}
                    onChange={(e) => {
                      setNewBug({ ...newBug, title: e.target.value });
                      resetDuplicateCheck();
                    }}
                    className="w-full px-4 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#8C8982] transition-colors"
                    placeholder="e.g. Login button unresponsive on mobile"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-bug-description"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
                  >
                    Description
                  </label>
                  <textarea
                    id="new-bug-description"
                    required
                    rows="3"
                    onInput={handleTextareaInput}
                    value={newBug.description}
                    onChange={(e) => {
                      setNewBug({ ...newBug, description: e.target.value });
                      resetDuplicateCheck();
                    }}
                    className="w-full px-4 py-3 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#8C8982] resize-none overflow-hidden transition-colors"
                    placeholder="Steps to reproduce, expected behavior, and observed error..."
                  />
                </div>

                {/* Duplicate Bug Hunter */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleCheckDuplicates}
                      disabled={(!newBug.title.trim() && !newBug.description.trim()) || isCheckingDuplicates}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] border border-[#E5E0D5] text-[#1A1918] text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isCheckingDuplicates ? (
                        <>
                          <Loader2 size={13} className="animate-spin text-[#9A6B22]" />
                          <span>Checking duplicates...</span>
                        </>
                      ) : (
                        <>
                          <Layers size={13} className="text-[#DFA142]" />
                          <span>Check Duplicates</span>
                        </>
                      )}
                    </button>

                    {hasCheckedDuplicates && duplicates.length === 0 && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold">
                        <CheckCircle2 size={13} />
                        <span>Clear to report — no duplicates found</span>
                      </span>
                    )}
                  </div>

                  {duplicateCheckError && (
                    <p className="text-xs font-medium text-red-600">{duplicateCheckError}</p>
                  )}

                  {hasCheckedDuplicates && duplicates.length > 0 && (
                    <div className="bg-[#FDF6E9] border border-[#EED9B3] rounded-2xl p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[#9A6B22] font-semibold text-xs uppercase tracking-wider">
                        <AlertTriangle size={14} className="shrink-0" />
                        <span>Potential Duplicates Found</span>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {duplicates.map((dup) => (
                          <div
                            key={dup._id}
                            className="bg-white p-3 rounded-xl border border-[#ECE8DF] space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs sm:text-sm font-semibold text-[#1A1918] leading-snug">
                                {dup.title}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleViewDuplicateBug(dup._id)}
                                className="shrink-0 px-2.5 py-1 rounded-full bg-[#F4F1EA] hover:bg-[#1A1918] hover:text-white border border-[#E8E3D9] text-[#1A1918] text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                View Bug
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  STATUS_BADGE_STYLES[dup.status] || STATUS_BADGE_STYLES['To Do']
                                }`}
                              >
                                {dup.status}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                  dup.similarity === 'High'
                                    ? 'bg-red-50 text-red-700 border-red-200/80'
                                    : 'bg-[#FDF6E9] text-[#9A6B22] border-[#EED9B3]'
                                }`}
                              >
                                {dup.similarity} Match
                              </span>
                            </div>

                            <p className="text-xs text-[#78756E] leading-relaxed">
                              {dup.reason}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Priority & Assign To Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="new-bug-priority"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
                    >
                      Priority
                    </label>
                    <select
                      id="new-bug-priority"
                      value={newBug.priority}
                      onChange={(e) => setNewBug({ ...newBug, priority: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm font-medium text-[#1A1918] transition-colors cursor-pointer"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-bug-assignee"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
                    >
                      Assign To
                    </label>
                    <select
                      id="new-bug-assignee"
                      value={newBug.assignedTo}
                      onChange={(e) => setNewBug({ ...newBug, assignedTo: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm font-medium text-[#1A1918] transition-colors cursor-pointer"
                    >
                      <option value="">Unassigned</option>
                      {user?.role === 'Admin' ? (
                        members.map((member) => (
                          <option key={member._id} value={member._id}>
                            {member.name}{member._id === user._id ? ' (You)' : ''}
                          </option>
                        ))
                      ) : (
                        <option value={user?._id}>Me ({user?.name})</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* Project & Page URL Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="new-bug-project"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
                    >
                      Project
                    </label>
                    <select
                      id="new-bug-project"
                      value={newBug.projectId}
                      onChange={(e) => setNewBug({ ...newBug, projectId: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm font-medium text-[#1A1918] transition-colors cursor-pointer"
                    >
                      <option value="">General / No Project</option>
                      {projects.map((project) => (
                        <option key={project._id} value={project._id}>
                          [{project.key}] {project.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-bug-page-url"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5"
                    >
                      Page / Route URL
                    </label>
                    <input
                      id="new-bug-page-url"
                      type="text"
                      value={newBug.pageUrl}
                      onChange={(e) => setNewBug({ ...newBug, pageUrl: e.target.value })}
                      placeholder="https://... (optional)"
                      className="w-full px-3.5 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] placeholder-[#8C8982] transition-colors"
                    />
                  </div>
                </div>

                {/* Screenshot Dropzone */}
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-1.5">
                    Screenshot (Optional)
                  </span>
                  <div className="relative rounded-2xl border border-dashed border-[#D6CFC2] hover:border-[#1A1918] bg-[#F8F6F2] transition-colors">
                    <input
                      id="new-bug-screenshot"
                      type="file"
                      className="hidden"
                      accept="image/png, image/jpeg, image/gif"
                      onClick={(e) => {
                        e.target.value = '';
                      }}
                      onChange={handleImageChange}
                    />

                    {imagePreview ? (
                      <div className="p-3.5 flex flex-col items-center gap-2.5">
                        <div className="relative w-full flex items-center justify-center">
                          <img
                            src={imagePreview}
                            alt="Screenshot preview"
                            loading="lazy"
                            decoding="async"
                            className="max-h-36 rounded-xl object-contain border border-[#E8E3D9] bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setImagePreview(null)}
                            aria-label="Remove screenshot"
                            title="Remove screenshot"
                            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <label
                          htmlFor="new-bug-screenshot"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E8E3D9] hover:border-[#1A1918] text-xs font-medium text-[#1A1918] transition-colors cursor-pointer"
                        >
                          <Upload size={12} />
                          <span>Replace image</span>
                        </label>
                      </div>
                    ) : (
                      <label
                        htmlFor="new-bug-screenshot"
                        className="flex flex-col items-center justify-center p-4 text-center cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full bg-white border border-[#E8E3D9] flex items-center justify-center mb-2">
                          <Upload size={17} className="text-[#78756E]" />
                        </div>
                        <p className="text-sm font-medium text-[#1A1918]">
                          Tap to attach a screenshot
                        </p>
                        <p className="text-[11px] text-[#8C8982] mt-0.5">
                          PNG, JPG or GIF
                        </p>
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-5 sm:px-6 py-4 border-t border-[#ECE8DF] bg-white flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={closeNewBugModal}
                  className="flex-1 py-2.5 px-4 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingBug}
                  className="flex-1 py-2.5 px-4 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-sm font-semibold transition-colors active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isCreatingBug ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>{(imagePreview || newBug.image) ? 'Uploading...' : 'Saving...'}</span>
                    </>
                  ) : (
                    <span>Save Bug</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXPANDED BUG / AI MODAL */}
      {selectedBug && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1918]/40 p-2 sm:p-4 md:p-6"
          onClick={closeExpandedBug}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="expanded-bug-title"
            className="bg-white relative w-full max-w-5xl h-[92dvh] md:h-[82vh] flex flex-col md:flex-row rounded-3xl border border-[#E8E3D9] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Tab Switcher Bar */}
            <div className="md:hidden flex items-center justify-between gap-2 px-4 py-3 border-b border-[#ECE8DF] bg-white shrink-0">
              <div
                className="flex-1 grid grid-cols-3 p-1 bg-[#F4F1EA] border border-[#E8E3D9] rounded-full"
                role="tablist"
                aria-label="Bug detail and AI views"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileModalTab === 'details'}
                  onClick={() => setMobileModalTab('details')}
                  className={`py-1.5 px-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    mobileModalTab === 'details'
                      ? 'bg-[#1A1918] text-white'
                      : 'text-[#57534E] hover:text-[#1A1918]'
                  }`}
                >
                  Details
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileModalTab === 'ai'}
                  onClick={() => {
                    setMobileModalTab('ai');
                    setAiTab('solution');
                  }}
                  className={`py-1.5 px-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    mobileModalTab === 'ai'
                      ? 'bg-[#1A1918] text-white'
                      : 'text-[#57534E] hover:text-[#1A1918]'
                  }`}
                >
                  Ask AI
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileModalTab === 'prompt'}
                  onClick={() => {
                    setMobileModalTab('prompt');
                    setAiTab('prompt');
                  }}
                  className={`py-1.5 px-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    mobileModalTab === 'prompt'
                      ? 'bg-[#1A1918] text-white'
                      : 'text-[#57534E] hover:text-[#1A1918]'
                  }`}
                >
                  Prompt
                </button>
              </div>
              <button
                type="button"
                onClick={closeExpandedBug}
                aria-label="Close modal"
                title="Close"
                className="w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#57534E] hover:text-[#1A1918] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Left Side: Bug Details */}
            <div
              className={`${
                mobileModalTab === 'details' ? 'flex' : 'hidden md:flex'
              } w-full md:w-1/2 flex-1 min-h-0 flex-col bg-white md:border-r md:border-[#ECE8DF]`}
            >
              <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 space-y-5">
                {/* Top Status & Controls Row */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {isEditingBug ? (
                      <select
                        value={editBugData.priority}
                        onChange={(e) =>
                          setEditBugData({ ...editBugData, priority: e.target.value })
                        }
                        aria-label="Edit priority"
                        className="px-3 py-1 bg-[#F8F6F2] border border-[#E5E0D5] rounded-full focus:outline-none focus:border-[#1A1918] text-[#1A1918] text-xs font-semibold cursor-pointer"
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    ) : (
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                          PRIORITY_BADGE_STYLES[selectedBug.priority] || PRIORITY_BADGE_STYLES.Medium
                        }`}
                      >
                        {selectedBug.priority} Priority
                      </span>
                    )}

                    <span
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                        STATUS_BADGE_STYLES[selectedBug.status] || STATUS_BADGE_STYLES['To Do']
                      }`}
                    >
                      {selectedBug.status}
                    </span>

                    {selectedBug.isRegression && selectedBug.status !== 'Squashed' && (
                      <span className="bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider inline-flex items-center gap-1">
                        <RotateCcw size={10} />
                        <span>REGRESSION</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {selectedBug.createdBy &&
                      selectedBug.createdBy._id === user._id &&
                      !isEditingBug && (
                        <button
                          type="button"
                          onClick={() => setIsEditingBug(true)}
                          className="w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#57534E] hover:text-[#1A1918] flex items-center justify-center transition-colors cursor-pointer"
                          title="Edit Bug"
                          aria-label="Edit Bug"
                        >
                          <Edit2 size={14} />
                        </button>
                      )}
                    {(selectedBug.createdBy?._id === user._id ||
                      !selectedBug.createdBy ||
                      user.role === 'Admin') && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBug(selectedBug)}
                        className="w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-red-50 text-[#57534E] hover:text-red-600 flex items-center justify-center transition-colors cursor-pointer"
                        title="Delete Bug"
                        aria-label="Delete Bug"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Title & Copyable ID Chip */}
                {isEditingBug ? (
                  <input
                    id="expanded-bug-title"
                    type="text"
                    value={editBugData.title}
                    onChange={(e) => setEditBugData({ ...editBugData, title: e.target.value })}
                    className="w-full text-xl sm:text-2xl font-bold tracking-tight px-4 py-2.5 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-[#1A1918]"
                  />
                ) : (
                  <div>
                    <h2
                      id="expanded-bug-title"
                      className="text-xl sm:text-2xl font-bold tracking-tight text-[#1A1918] leading-snug"
                    >
                      {selectedBug.title}
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyBugId(selectedBug._id)}
                      title="Copy full Bug ID"
                      className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] border border-[#E8E3D9] text-[11px] font-mono text-[#57534E] hover:text-[#1A1918] transition-colors cursor-pointer"
                    >
                      {bugIdCopied ? (
                        <>
                          <Check size={11} className="text-[#16A34A]" />
                          <span className="text-[#16A34A] font-sans font-semibold">Copied ID</span>
                        </>
                      ) : (
                        <>
                          <Hash size={11} />
                          <span>{selectedBug._id?.slice(-6)}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Structured Key-Value Metadata Card */}
                {(() => {
                  const selectedBugProject = resolveBugProject(selectedBug, projects);
                  const hasExternalPageUrl =
                    typeof selectedBug.pageUrl === 'string' &&
                    /^https?:\/\//i.test(selectedBug.pageUrl.trim());

                  return (
                <div className="bg-[#FAF8F4] rounded-2xl border border-[#ECE8DF] divide-y divide-[#ECE8DF]">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#78756E] shrink-0">Reported by</span>
                    <span className="text-xs font-medium text-[#1A1918] text-right truncate">
                      {selectedBug.createdBy?.name ||
                        (selectedBug.source === 'Auto-Captured'
                          ? 'SDK Auto-Capture'
                          : 'Team Member')}{' '}
                      · {timeAgo(selectedBug.createdAt)}
                    </span>
                  </div>

                  <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#78756E] shrink-0">Source</span>
                    {selectedBug.source === 'Auto-Captured' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDF6E9] border border-[#EED9B3] text-[#8F6018] text-[11px] font-semibold">
                        <Radio size={11} />
                        <span>Auto-Captured</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-[#E8E3D9] text-[#57534E] text-[11px] font-medium">
                        Manual
                      </span>
                    )}
                  </div>

                  {(selectedBug.occurrences > 1 ||
                    selectedBug.source === 'Auto-Captured') && (
                    <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <span className="text-xs text-[#78756E] shrink-0">Occurrences</span>
                      <span className="text-xs font-medium text-[#1A1918] text-right tabular-nums">
                        {selectedBug.occurrences || 1}{' '}
                        {(selectedBug.occurrences || 1) === 1 ? 'hit' : 'hits'} • Last seen{' '}
                        {timeAgo(selectedBug.lastSeenAt || selectedBug.updatedAt)}
                      </span>
                    </div>
                  )}

                  <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <label
                      htmlFor="expanded-bug-project"
                      className="text-xs text-[#78756E] shrink-0"
                    >
                      Project
                    </label>
                    {isEditingBug ? (
                      <select
                        id="expanded-bug-project"
                        value={editBugData.projectId}
                        onChange={(e) =>
                          setEditBugData({ ...editBugData, projectId: e.target.value })
                        }
                        className="px-3 py-1 bg-white border border-[#E5E0D5] hover:border-[#1A1918]/30 rounded-full focus:outline-none focus:border-[#1A1918] text-[#1A1918] text-xs font-medium cursor-pointer max-w-[210px]"
                      >
                        <option value="">General / No Project</option>
                        {projects.map((project) => (
                          <option key={project._id} value={project._id}>
                            [{project.key}] {project.name}
                          </option>
                        ))}
                      </select>
                    ) : selectedBugProject ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#E8E3D9] text-[#1A1918] text-xs font-medium max-w-[220px] truncate">
                        <span className="font-mono text-[10px] font-semibold text-[#8F6018]">
                          [{selectedBugProject.key}]
                        </span>
                        <span className="truncate">{selectedBugProject.name}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-[#78756E]">General / No Project</span>
                    )}
                  </div>

                  {(isEditingBug || selectedBug.pageUrl) && (
                    <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                      <label
                        htmlFor="expanded-bug-page-url"
                        className="text-xs text-[#78756E] shrink-0"
                      >
                        Page URL
                      </label>
                      {isEditingBug ? (
                        <input
                          id="expanded-bug-page-url"
                          type="text"
                          value={editBugData.pageUrl}
                          onChange={(e) =>
                            setEditBugData({ ...editBugData, pageUrl: e.target.value })
                          }
                          placeholder="https://... (optional)"
                          className="px-3 py-1 bg-white border border-[#E5E0D5] focus:outline-none focus:border-[#1A1918] rounded-full text-xs text-[#1A1918] w-full max-w-[230px]"
                        />
                      ) : hasExternalPageUrl ? (
                        <a
                          href={selectedBug.pageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1A1918] hover:underline truncate max-w-[230px]"
                          title={selectedBug.pageUrl}
                        >
                          <span className="truncate">{selectedBug.pageUrl}</span>
                          <ExternalLink size={11} className="shrink-0 text-[#78756E]" />
                        </a>
                      ) : (
                        <span
                          className="text-xs font-mono text-[#57534E] truncate max-w-[230px]"
                          title={selectedBug.pageUrl}
                        >
                          {selectedBug.pageUrl}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="px-4 py-2.5 flex items-center justify-between gap-3">
                    <label
                      htmlFor="expanded-bug-assignee"
                      className="text-xs text-[#78756E] shrink-0"
                    >
                      Assigned to
                    </label>
                    {user.role === 'Admin' ||
                    !selectedBug.assignedTo ||
                    selectedBug.assignedTo._id === user._id ? (
                      <select
                        id="expanded-bug-assignee"
                        value={
                          isEditingBug ? editBugData.assignedTo : selectedBug.assignedTo?._id || ''
                        }
                        onChange={(e) => {
                          if (isEditingBug) {
                            setEditBugData({ ...editBugData, assignedTo: e.target.value });
                          } else {
                            handleAssignBug(selectedBug._id, e.target.value);
                          }
                        }}
                        className="px-3 py-1 bg-white border border-[#E5E0D5] hover:border-[#1A1918]/30 rounded-full focus:outline-none focus:border-[#1A1918] text-[#1A1918] text-xs font-medium cursor-pointer max-w-[210px]"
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
                      <div className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full bg-white border border-[#E8E3D9] text-[#1A1918] text-xs font-medium">
                        <span className="w-4 h-4 rounded-full bg-[#1A1918] text-white flex items-center justify-center text-[9px] font-semibold shrink-0">
                          {getInitials(selectedBug.assignedTo.name)}
                        </span>
                        <span>{selectedBug.assignedTo.name}</span>
                      </div>
                    )}
                  </div>

                  {!isEditingBug &&
                    ((selectedBug.tags && selectedBug.tags.length > 0) ||
                      taggingBugIds.includes(selectedBug._id)) && (
                      <div className="px-4 py-3 flex items-start justify-between gap-3">
                        <span className="text-xs text-[#78756E] shrink-0 pt-0.5">Tags</span>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {selectedBug.tags && selectedBug.tags.length > 0 ? (
                            selectedBug.tags.map((tag, idx) => (
                              <span
                                key={idx}
                                className="text-[11px] font-medium px-2 py-0.5 bg-white border border-[#E8E3D9] text-[#57534E] rounded-md"
                              >
                                {tag}
                              </span>
                            ))
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 bg-[#FDF6E9] text-[#9A6B22] border border-[#EED9B3] rounded-md animate-pulse">
                              <Terminal size={10} />
                              <span>AI tagging...</span>
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                </div>
                  );
                })()}

                {/* Description Section */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982]">
                      Description
                    </h3>
                    {!isEditingBug && selectedBug.description?.trim() && (
                      <button
                        type="button"
                        onClick={handleSummarizeBug}
                        disabled={isSummarizing}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F1EA] hover:bg-[#1A1918] hover:text-white text-[#1A1918] text-xs font-medium transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {isSummarizing ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            <span>Summarizing...</span>
                          </>
                        ) : (
                          <>
                            <AlignLeft size={12} />
                            <span>Summarize</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {!isEditingBug && summaryError && (
                    <p className="text-xs font-medium text-red-600 mb-2">{summaryError}</p>
                  )}

                  {!isEditingBug && bugSummary && (
                    <div className="mb-3 p-3.5 rounded-2xl bg-[#FDF6E9] border border-[#EED9B3]">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9A6B22]">
                          <AlignLeft size={12} />
                          <span>AI Summary</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setBugSummary('')}
                          aria-label="Dismiss summary"
                          title="Dismiss"
                          className="w-6 h-6 rounded-full text-[#78756E] hover:text-[#1A1918] hover:bg-white/80 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <p className="text-xs sm:text-sm text-[#1A1918] leading-relaxed">
                        {bugSummary}
                      </p>
                    </div>
                  )}

                  {isEditingBug ? (
                    <textarea
                      rows="4"
                      onInput={handleTextareaInput}
                      value={editBugData.description}
                      onChange={(e) =>
                        setEditBugData({ ...editBugData, description: e.target.value })
                      }
                      className="w-full px-4 py-3 bg-[#F8F6F2] border border-[#E5E0D5] rounded-2xl focus:outline-none focus:border-[#1A1918] focus:bg-white text-sm text-[#1A1918] resize-none overflow-hidden transition-colors"
                    />
                  ) : (
                    <p className="text-sm text-[#1A1918] leading-relaxed whitespace-pre-wrap">
                      {selectedBug.description}
                    </p>
                  )}
                </div>

                {/* Attached Screenshot */}
                {!isEditingBug && selectedBug.imageUrl && (
                  <div className="border border-[#ECE8DF] bg-[#FAF8F4] rounded-2xl overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#ECE8DF] flex items-center gap-2">
                      <ImageIcon size={13} className="text-[#78756E]" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982]">
                        Attached Screenshot
                      </span>
                    </div>
                    <a href={selectedBug.imageUrl} target="_blank" rel="noreferrer" className="block bg-white">
                      <img
                        src={selectedBug.imageUrl}
                        alt="Bug screenshot"
                        loading="lazy"
                        decoding="async"
                        className="w-full max-h-72 object-contain hover:opacity-95 transition-opacity cursor-zoom-in"
                      />
                    </a>
                  </div>
                )}

                {/* Activity & Comments */}
                {!isEditingBug && (
                  <div className="pt-4 border-t border-[#ECE8DF]">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-3 flex items-center gap-1.5">
                      <MessageSquare size={13} />
                      <span>Activity & Comments</span>
                    </h3>

                    {selectedBug.comments?.length > 0 ? (
                      <div className="bg-[#FAF8F4] border border-[#ECE8DF] rounded-2xl divide-y divide-[#ECE8DF] max-h-56 overflow-y-auto mb-3">
                        {selectedBug.comments.map((comment) => {
                          const isSystemComment = !comment.createdBy;
                          const authorLabel =
                            comment.createdBy?.name ||
                            comment.authorName ||
                            'Squash Monitor';

                          return (
                            <div
                              key={comment._id}
                              className={`p-3.5 ${
                                isSystemComment
                                  ? 'bg-[#FEF2F2]/60 border-l-2 border-l-[#FECACA]'
                                  : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-xs font-semibold text-[#1A1918] flex items-center gap-1.5">
                                  {isSystemComment ? (
                                    <AlertTriangle
                                      size={12}
                                      className="text-[#DC2626] shrink-0"
                                    />
                                  ) : (
                                    <UserIcon
                                      size={12}
                                      className="text-[#8C8982] shrink-0"
                                    />
                                  )}
                                  <span>{authorLabel}</span>
                                  {isSystemComment && (
                                    <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626]">
                                      SYSTEM
                                    </span>
                                  )}
                                </span>
                                <span className="text-[11px] font-medium text-[#8C8982] tabular-nums">
                                  {timeAgo(comment.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-[#57534E] whitespace-pre-wrap leading-relaxed">
                                {comment.text}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-[#8C8982] bg-[#FAF8F4] border border-[#ECE8DF] rounded-2xl py-4 text-center mb-3">
                        No comments yet. Start the discussion!
                      </p>
                    )}

                    <form onSubmit={handleAddComment} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Add a comment..."
                        className="flex-1 px-4 py-2 text-xs sm:text-sm bg-[#F8F6F2] border border-[#E5E0D5] rounded-full focus:outline-none focus:border-[#1A1918] focus:bg-white text-[#1A1918] placeholder-[#8C8982] transition-colors"
                      />
                      <button
                        type="submit"
                        disabled={!newComment.trim() || isSubmittingComment}
                        className="px-4 py-2 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-40 active:scale-[0.98] cursor-pointer"
                      >
                        Post
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Sticky Bottom Action Bar */}
              <div className="px-5 sm:px-7 py-4 border-t border-[#ECE8DF] bg-white flex items-center gap-2.5 shrink-0">
                {isEditingBug ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsEditingBug(false)}
                      className="flex-1 py-2.5 px-4 text-sm rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <X size={15} />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEdit}
                      disabled={isSavingEdit}
                      className="flex-1 py-2.5 px-4 text-sm rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white font-semibold transition-colors active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {isSavingEdit ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Save size={15} />
                          <span>Save</span>
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <>
                    {selectedBug.status === 'To Do' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(selectedBug._id, 'In Progress', null)}
                        className="flex-1 py-2.5 px-4 text-sm rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ArrowRight size={15} />
                        <span>Start Working</span>
                      </button>
                    )}
                    {selectedBug.status === 'In Progress' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(selectedBug._id, 'Squashed', null)}
                        className="flex-1 py-2.5 px-4 text-sm rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Check size={15} />
                        <span>Squash</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closeExpandedBug}
                      className={`${
                        selectedBug.status === 'Squashed' ? 'flex-1' : 'px-5'
                      } py-2.5 text-sm rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#1A1918] font-semibold transition-colors cursor-pointer`}
                    >
                      Close
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Right Side: Ask AI & Prompt Engine */}
            <div
              className={`${
                mobileModalTab !== 'details' ? 'flex' : 'hidden md:flex'
              } w-full md:w-1/2 flex-1 min-h-0 flex-col bg-white overflow-hidden`}
            >
              {/* Desktop Panel Header */}
              <div className="hidden md:flex items-center justify-between gap-3 px-6 py-4 border-b border-[#ECE8DF] bg-white shrink-0">
                <div
                  className="inline-flex p-1 bg-[#F4F1EA] border border-[#E8E3D9] rounded-full"
                  role="tablist"
                  aria-label="AI tools"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={aiTab === 'solution'}
                    onClick={() => {
                      setAiTab('solution');
                      setMobileModalTab('ai');
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      aiTab === 'solution'
                        ? 'bg-[#1A1918] text-white'
                        : 'text-[#57534E] hover:text-[#1A1918]'
                    }`}
                  >
                    <Terminal size={13} />
                    <span>In-App AI</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={aiTab === 'prompt'}
                    onClick={() => {
                      setAiTab('prompt');
                      setMobileModalTab('prompt');
                    }}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      aiTab === 'prompt'
                        ? 'bg-[#1A1918] text-white'
                        : 'text-[#57534E] hover:text-[#1A1918]'
                    }`}
                  >
                    <Copy size={13} />
                    <span>Prompt</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={closeExpandedBug}
                  aria-label="Close modal"
                  title="Close"
                  className="w-8 h-8 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#57534E] hover:text-[#1A1918] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-7 flex flex-col min-h-0">
                {aiTab === 'solution' && (
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="flex items-start gap-3 mb-5 shrink-0">
                      <div className="w-9 h-9 rounded-xl bg-[#FDF6E9] border border-[#EED9B3] text-[#9A6B22] flex items-center justify-center shrink-0">
                        <Terminal size={17} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#1A1918] tracking-tight">
                          Ask Squash AI
                        </h3>
                        <p className="text-xs text-[#78756E] mt-0.5 leading-relaxed">
                          Analyze this bug context and generate an actionable fix plan in seconds.
                        </p>
                      </div>
                    </div>

                    {!aiSolution && !isAiLoading ? (
                      <div className="bg-[#FAF8F4] rounded-2xl border border-[#ECE8DF] p-5 sm:p-6 text-center space-y-4">
                        <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                          Ready when you are — get likely root causes, debugging steps, and a suggested patch.
                        </p>
                        <button
                          type="button"
                          onClick={handleAskAI}
                          className="w-full py-3 px-5 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-sm font-semibold transition-colors active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Code2 size={15} className="text-[#DFA142]" />
                          <span>Ask AI for Fix</span>
                        </button>
                      </div>
                    ) : isAiLoading ? (
                      <div className="flex-1 bg-[#FAF8F4] rounded-2xl border border-[#ECE8DF] p-6 flex flex-col items-center justify-center text-center gap-3 min-h-[200px]">
                        <Loader2 size={26} className="animate-spin text-[#DFA142]" />
                        <div>
                          <p className="text-sm font-semibold text-[#1A1918]">
                            Analyzing bug details...
                          </p>
                          <p className="text-xs text-[#78756E] mt-0.5">
                            Inspecting description & drafting fix steps
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col min-h-0">
                        <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] inline-flex items-center gap-1.5">
                            <Code2 size={12} className="text-[#DFA142]" />
                            <span>Suggested Fix</span>
                          </span>
                        </div>
                        <div className="flex-1 p-4 bg-[#FAF8F4] border border-[#E8E3D9] rounded-2xl text-xs sm:text-sm text-[#1A1918] overflow-y-auto whitespace-pre-wrap leading-relaxed min-h-[180px]">
                          {formatAIResponse(aiSolution)}
                        </div>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={handleSaveAiFixToComments}
                            disabled={isSavingAiComment || aiSavedToComments}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                              aiSavedToComments
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 cursor-default'
                                : 'bg-[#1A1918] hover:bg-[#2F2D2B] text-white disabled:opacity-60'
                            }`}
                          >
                            {aiSavedToComments ? (
                              <>
                                <Check size={13} />
                                <span>Saved to Comments</span>
                              </>
                            ) : isSavingAiComment ? (
                              <>
                                <Loader2 size={13} className="animate-spin" />
                                <span>Saving...</span>
                              </>
                            ) : (
                              <>
                                <MessageSquarePlus size={13} />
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
                            className="px-3.5 py-2 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] text-[#57534E] hover:text-[#1A1918] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {aiTab === 'prompt' && (
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="mb-4 shrink-0">
                      <h3 className="text-base font-bold text-[#1A1918] tracking-tight">
                        Prompt Engine
                      </h3>
                      <p className="text-xs text-[#78756E] mt-0.5 leading-relaxed">
                        Generate a structured debugging prompt tailored to this bug, then open it in your preferred AI workspace.
                      </p>
                    </div>

                    {!generatedPrompt ? (
                      <div className="bg-[#FAF8F4] rounded-2xl border border-[#ECE8DF] p-5 sm:p-6 text-center space-y-4">
                        <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                          Includes priority, title, description, tags, and debugging instructions ready to paste.
                        </p>
                        <button
                          type="button"
                          onClick={generatePrompt}
                          className="w-full py-3 px-5 rounded-full bg-[#1A1918] hover:bg-[#2F2D2B] text-white text-sm font-semibold transition-colors active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Copy size={15} />
                          <span>Generate Prompt</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col min-h-0">
                        <div className="relative flex-1 flex flex-col min-h-[200px]">
                          <textarea
                            readOnly
                            value={generatedPrompt}
                            className="flex-1 w-full p-4 pr-20 bg-[#FAF8F4] border border-[#E8E3D9] rounded-2xl text-xs sm:text-[13px] font-mono text-[#1A1918] resize-none focus:outline-none leading-relaxed"
                          />
                          <button
                            type="button"
                            onClick={copyPrompt}
                            className="absolute top-3 right-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F4F1EA] hover:bg-[#EAE5DA] border border-[#E8E3D9] text-[#1A1918] text-[11px] font-semibold transition-colors cursor-pointer"
                            title="Copy Prompt"
                          >
                            {promptCopied ? (
                              <>
                                <Check size={12} className="text-[#16A34A]" />
                                <span className="text-[#16A34A]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={12} />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="mt-4 shrink-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8C8982] mb-2.5">
                            Copy & open in
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            {EXTERNAL_AI_PROVIDERS.map((provider) => {
                              const ProviderIcon = provider.icon;
                              const isLaunching = launchedProvider === provider.name;
                              return (
                                <button
                                  key={provider.name}
                                  type="button"
                                  onClick={() => handleLaunchExternalAI(provider.url, provider.name)}
                                  className="py-2.5 px-2 bg-white border border-[#E8E3D9] hover:border-[#1A1918] rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1A1918] transition-colors cursor-pointer"
                                >
                                  {isLaunching ? (
                                    <>
                                      <Check size={14} className="shrink-0 text-[#16A34A]" />
                                      <span className="truncate">Copied!</span>
                                    </>
                                  ) : (
                                    <>
                                      <ProviderIcon
                                        size={14}
                                        className={`shrink-0 ${provider.iconClass}`}
                                      />
                                      <span>{provider.name}</span>
                                    </>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {launchedProvider && (
                            <p className="mt-2 text-[11px] font-medium text-[#78756E] text-center">
                              Prompt copied to clipboard — press Ctrl+V (or Cmd+V) to paste.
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

      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onCreated={handleProjectCreated}
        onWorkspaceAccessRevoked={handleLogout}
        onToast={addToast}
      />

      <ConnectProjectModal
        key={connectingProject?._id || 'connect-modal'}
        isOpen={Boolean(connectingProject)}
        project={connectingProject}
        currentUser={user}
        onClose={() => setConnectingProject(null)}
        onProjectUpdated={handleProjectUpdated}
        onProjectDeleted={handleProjectDeleted}
        onTestBugCaptured={handleTestBugCaptured}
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
