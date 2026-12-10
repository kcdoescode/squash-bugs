const crypto = require('crypto');
const mongoose = require('mongoose');
const Project = require('../models/Project');
const Bug = require('../models/Bug');
const { analyzeBugAndGenerateTags } = require('../utils/aiService');

const VALID_PRIORITIES = new Set(['Low', 'Medium', 'High', 'Critical']);

const generateProjectApiKey = () => `sb_live_${crypto.randomBytes(16).toString('hex')}`;

const buildCrashFingerprint = (projectId, title, stack = '') => {
  const normalizedTitle = String(title || '')
    .toLowerCase()
    .trim()
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
    .replace(/\b[0-9a-f]{16,}\b/gi, '<hex>')
    .replace(/\b\d+\b/g, '<num>')
    .replace(/\s+/g, ' ');

  const stackLines = String(stack || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const firstStackFrame =
    stackLines.find((line) => /^at\s+/i.test(line)) || stackLines[0] || '';

  return crypto
    .createHash('sha256')
    .update(`${projectId}|${normalizedTitle}|${firstStackFrame.toLowerCase()}`)
    .digest('hex');
};

const populateIngestedBug = (bugId) =>
  Bug.findById(bugId)
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email')
    .populate('projectId', 'name key liveUrl repoUrl')
    .populate('comments.createdBy', 'name email');

const deriveProjectKey = (name, requestedKey) => {
  const cleanedRequested =
    typeof requestedKey === 'string'
      ? requestedKey.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
      : '';

  if (cleanedRequested.length >= 2) {
    return cleanedRequested;
  }

  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);

  if (words.length >= 2) {
    const initials = words.map((word) => word[0]).join('').toUpperCase().slice(0, 6);
    if (initials.length >= 2) {
      return initials;
    }
  }

  const compact = words.join('').toUpperCase();
  if (compact.length >= 2) {
    return compact.slice(0, Math.min(4, compact.length));
  }

  return `${compact || 'P'}X`.slice(0, 2);
};

const formatProjectResponse = (projectDoc, role) => {
  const projectObj = typeof projectDoc.toObject === 'function' ? projectDoc.toObject() : projectDoc;
  return {
    ...projectObj,
    canManageKey: role === 'Admin',
  };
};

const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({ organizationId: req.user.organizationId })
      .sort({ createdAt: 1 })
      .lean();

    return res.json(projects.map((project) => formatProjectResponse(project, req.user.role)));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const createProject = async (req, res) => {
  try {
    const { name, key, liveUrl, repoUrl } = req.body || {};
    const trimmedName = typeof name === 'string' ? name.trim() : '';

    if (!trimmedName) {
      return res.status(400).json({ message: 'Project name is required.' });
    }

    const derivedKey = deriveProjectKey(trimmedName, key);
    const project = await Project.create({
      name: trimmedName,
      key: derivedKey,
      liveUrl: typeof liveUrl === 'string' ? liveUrl.trim() : '',
      repoUrl: typeof repoUrl === 'string' ? repoUrl.trim() : '',
      apiKey: generateProjectApiKey(),
      organizationId: req.user.organizationId,
      createdBy: req.user._id,
    });

    return res.status(201).json(formatProjectResponse(project, req.user.role));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const regenerateProjectKey = async (req, res) => {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ message: 'Only Admins can regenerate project API keys.' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    const updatedProject = await Project.findOneAndUpdate(
      { _id: id, organizationId: req.user.organizationId },
      { $set: { apiKey: generateProjectApiKey() } },
      { new: true }
    );

    if (!updatedProject) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    return res.json(formatProjectResponse(updatedProject, req.user.role));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const deleteProject = async (req, res) => {
  try {
    if (req.user.role !== 'Admin') {
      return res.status(403).json({ message: 'Only Admins can delete projects.' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    const deletedProject = await Project.findOneAndDelete({
      _id: id,
      organizationId: req.user.organizationId,
    });

    if (!deletedProject) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    await Bug.updateMany(
      { organizationId: req.user.organizationId, projectId: id },
      { $set: { projectId: null } }
    );

    return res.json({ message: 'Project deleted successfully.', id });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

/**
 * Public crash capture webhook authenticated by x-project-key header.
 */
const ingestExternalBug = async (req, res) => {
  try {
    const rawApiKey = req.headers['x-project-key'];
    const apiKey = typeof rawApiKey === 'string' ? rawApiKey.trim() : '';

    if (!apiKey) {
      return res.status(401).json({ message: 'Invalid or missing x-project-key header.' });
    }

    const project = await Project.findOne({ apiKey });
    if (!project) {
      return res.status(401).json({ message: 'Invalid or missing x-project-key header.' });
    }

    const { title, description, message, stack, pageUrl, priority } = req.body || {};

    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    const cleanMessage = typeof message === 'string' ? message.trim() : '';
    const bugTitle = cleanTitle || cleanMessage;

    if (!bugTitle) {
      return res.status(400).json({ message: 'Bug title or error message is required.' });
    }

    const cleanDescription = typeof description === 'string' ? description.trim() : '';
    const cleanStack = typeof stack === 'string' ? stack.trim() : '';
    const bugDescription =
      cleanDescription ||
      cleanStack ||
      'Automatically captured runtime error from connected application.';

    const resolvedPriority = VALID_PRIORITIES.has(priority) ? priority : 'High';
    const resolvedPageUrl =
      (typeof pageUrl === 'string' && pageUrl.trim()) || project.liveUrl || '';
    const fingerprint = buildCrashFingerprint(project._id.toString(), bugTitle, cleanStack);

    const existingBug = await Bug.findOne({
      organizationId: project.organizationId,
      projectId: project._id,
      fingerprint,
    }).sort({ updatedAt: -1 });

    if (existingBug) {
      existingBug.occurrences = (existingBug.occurrences || 1) + 1;
      existingBug.lastSeenAt = new Date();

      if (typeof pageUrl === 'string' && pageUrl.trim()) {
        existingBug.pageUrl = pageUrl.trim();
      }

      if (existingBug.occurrences >= 5 && existingBug.priority !== 'Critical') {
        existingBug.priority = 'Critical';
      }

      const wasSquashed = existingBug.status === 'Squashed';
      if (wasSquashed) {
        existingBug.status = 'To Do';
        existingBug.isRegression = true;
        existingBug.comments.push({
          text: `Regression detected: This previously squashed crash occurred again in production (hit #${existingBug.occurrences}).`,
          createdBy: null,
          authorName: 'Squash Monitor',
        });
      }

      await existingBug.save();

      const populatedExisting = await populateIngestedBug(existingBug._id);
      return res.status(200).json({
        ...populatedExisting.toObject(),
        grouped: true,
        reopened: wasSquashed,
      });
    }

    const bug = await Bug.create({
      title: bugTitle,
      description: bugDescription,
      status: 'To Do',
      priority: resolvedPriority,
      source: 'Auto-Captured',
      pageUrl: resolvedPageUrl,
      fingerprint,
      occurrences: 1,
      lastSeenAt: new Date(),
      isRegression: false,
      tags: ['Auto-Captured'],
      organizationId: project.organizationId,
      projectId: project._id,
      createdBy: null,
      assignedTo: null,
    });

    const populatedBug = await populateIngestedBug(bug._id);

    res.status(201).json({
      ...populatedBug.toObject(),
      grouped: false,
      reopened: false,
    });

    (async () => {
      try {
        const aiTags = await analyzeBugAndGenerateTags(bugTitle, bugDescription);
        if (Array.isArray(aiTags) && aiTags.length > 0) {
          const mergedTags = Array.from(new Set(['Auto-Captured', ...aiTags]));
          await Bug.findByIdAndUpdate(bug._id, { $set: { tags: mergedTags } });
        }
      } catch (err) {
        console.error('Background AI tagging failed:', err.message);
      }
    })();
  } catch (error) {
    console.error('External Bug Ingest Error:', error);
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getProjects,
  createProject,
  regenerateProjectKey,
  deleteProject,
  ingestExternalBug,
  generateProjectApiKey,
  buildCrashFingerprint,
};
