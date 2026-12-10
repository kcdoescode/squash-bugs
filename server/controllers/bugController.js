const mongoose = require('mongoose');
const Bug = require('../models/Bug');
const User = require('../models/User');
const Project = require('../models/Project');
const {
  analyzeBugAndGenerateTags,
  suggestBugFix,
  findDuplicateBugs,
  summarizeBug,
} = require('../utils/aiService');
const cloudinary = require('../config/cloudinary');

const populateBugDetails = (query) =>
  query
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email')
    .populate('comments.createdBy', 'name email')
    .populate('projectId', 'name key liveUrl repoUrl');

const resolveProjectId = async (projectId, organizationId) => {
  if (projectId === '' || projectId === null) {
    return { value: null };
  }

  if (projectId === undefined) {
    return { value: undefined };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { error: 'Invalid project ID' };
  }

  const project = await Project.findOne({
    _id: projectId,
    organizationId,
  }).select('_id');

  if (!project) {
    return { error: 'Selected project does not belong to this workspace' };
  }

  return { value: project._id };
};

const resolveAssignedUserId = async (assignedTo, organizationId) => {
  if (assignedTo === '' || assignedTo === null) {
    return { value: null };
  }

  if (assignedTo === undefined) {
    return { value: undefined };
  }

  if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
    return { error: 'Invalid assignee user ID' };
  }

  const assignee = await User.findOne({
    _id: assignedTo,
    organizationId,
  }).select('_id');

  if (!assignee) {
    return { error: 'Assigned user does not belong to this workspace' };
  }

  return { value: assignee._id };
};

const getBugs = async (req, res) => {
  try {
    const bugs = await populateBugDetails(
      Bug.find({ organizationId: req.user.organizationId })
    ).sort({ createdAt: -1 });
    res.json(bugs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createBug = async (req, res) => {
  try {
    const { title, description, priority, image, assignedTo, projectId, pageUrl } = req.body;

    const hasAssignee =
      assignedTo !== undefined && assignedTo !== null && assignedTo !== '';

    if (
      req.user.role !== 'Admin' &&
      hasAssignee &&
      assignedTo.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: 'Members can only assign bugs to themselves.',
      });
    }

    const [{ value: resolvedAssignee, error: assigneeError }, { value: resolvedProjectId, error: projectError }] =
      await Promise.all([
        resolveAssignedUserId(assignedTo, req.user.organizationId),
        resolveProjectId(projectId, req.user.organizationId),
      ]);

    if (assigneeError) {
      return res.status(400).json({ message: assigneeError });
    }
    if (projectError) {
      return res.status(400).json({ message: projectError });
    }

    // 1. Upload Image to Cloudinary (If provided)
    let imageUrl = '';
    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image, {
        folder: 'squash_bugs',
        resource_type: 'image',
        quality: 'auto',
        fetch_format: 'auto',
      });
      imageUrl = uploadResponse.secure_url;
    }

    // 2. Save Bug to MongoDB immediately with empty tags
    const bug = await Bug.create({
      title,
      description,
      priority,
      imageUrl,
      tags: [],
      organizationId: req.user.organizationId,
      projectId: resolvedProjectId ?? null,
      pageUrl: typeof pageUrl === 'string' ? pageUrl.trim() : '',
      createdBy: req.user._id,
      assignedTo: resolvedAssignee ?? null
    });

    const populatedBug = await populateBugDetails(Bug.findById(bug._id));
    res.status(201).json(populatedBug);

    // 3. Generate AI tags in the background without blocking the response
    (async () => {
      try {
        const tags = await analyzeBugAndGenerateTags(title, description);
        if (Array.isArray(tags) && tags.length > 0) {
          await Bug.findByIdAndUpdate(bug._id, { $set: { tags } });
        }
      } catch (err) {
        console.error('Background AI tagging failed:', err.message);
      }
    })();

  } catch (error) {
    console.error("Bug Creation Error:", error);
    res.status(500).json({ message: error.message });
  }
};

const updateBug = async (req, res) => {
  try {
    const { id } = req.params;
    
    const bug = await Bug.findById(id);
    if (!bug) return res.status(404).json({ message: 'Bug not found' });
    if (bug.organizationId.toString() !== req.user.organizationId.toString()) {
        return res.status(403).json({ message: 'Unauthorized across organizations' });
    }

    const updateData = { ...req.body };
    delete updateData.organizationId;
    delete updateData.createdBy;
    delete updateData.source;

    if (req.body.status === 'Squashed') {
      updateData.isRegression = false;
    }

    if (req.body.projectId !== undefined) {
      const { value: resolvedProjectId, error: projectError } = await resolveProjectId(
        req.body.projectId,
        req.user.organizationId
      );
      if (projectError) {
        return res.status(400).json({ message: projectError });
      }
      updateData.projectId = resolvedProjectId;
    }

    if (req.body.pageUrl !== undefined) {
      updateData.pageUrl = typeof req.body.pageUrl === 'string' ? req.body.pageUrl.trim() : '';
    }

    if (req.body.assignedTo !== undefined) {
      if (req.user.role !== 'Admin') {
        if (
          bug.assignedTo &&
          bug.assignedTo.toString() !== req.user._id.toString()
        ) {
          return res.status(403).json({
            message: 'Only Admins can reassign a bug assigned to another member.',
          });
        }

        const nextAssignee = req.body.assignedTo;
        const isAssigningOther =
          nextAssignee !== null &&
          nextAssignee !== '' &&
          nextAssignee.toString() !== req.user._id.toString();

        if (isAssigningOther) {
          return res.status(403).json({
            message: 'Members can only assign bugs to themselves.',
          });
        }
      }

      const { value: resolvedAssignee, error: assigneeError } = await resolveAssignedUserId(
        req.body.assignedTo,
        req.user.organizationId
      );
      if (assigneeError) {
        return res.status(400).json({ message: assigneeError });
      }
      updateData.assignedTo = resolvedAssignee;
    }

    const updatedBug = await populateBugDetails(
      Bug.findByIdAndUpdate(
        id, 
        updateData, 
        { new: true } 
      )
    );

    res.json(updatedBug);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const deleteBug = async (req, res) => {
  try {
    const { id } = req.params;

    const bug = await Bug.findById(id);
    if (!bug) return res.status(404).json({ message: 'Bug not found' });

    if (bug.organizationId.toString() !== req.user.organizationId.toString()) {
      return res.status(403).json({ message: 'Unauthorized across organizations' });
    }

    const isOwner = bug.createdBy?.toString() === req.user._id.toString();
    const isUnowned = !bug.createdBy;
    if (!isOwner && !isUnowned && req.user.role !== 'Admin') {
      return res.status(403).json({ message: 'Not authorized to delete this bug' });
    }

    await Bug.findByIdAndDelete(id);
    res.json({ message: 'Bug deleted successfully', id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const analyzeBug = async (req, res) => {
    try {
      const { title, description } = req.body;
      const solution = await suggestBugFix(title, description);
      res.json({ solution });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
};

const checkDuplicates = async (req, res) => {
  try {
    const { title = '', description = '' } = req.body || {};
    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    const trimmedDescription = typeof description === 'string' ? description.trim() : '';

    if (!trimmedTitle && !trimmedDescription) {
      return res.status(400).json({ message: 'Please enter a title or description first.' });
    }

    const existingBugs = await Bug.find({
      organizationId: req.user.organizationId,
      status: { $ne: 'Squashed' },
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .select('_id title description status priority')
      .lean();

    const aiMatches = await findDuplicateBugs(
      trimmedTitle,
      trimmedDescription,
      existingBugs
    );

    const bugById = new Map(
      existingBugs.map((bug) => [bug._id.toString(), bug])
    );
    const seenIds = new Set();

    const duplicates = aiMatches.reduce((acc, match) => {
      const matchedBug = bugById.get(String(match.id));
      if (!matchedBug) return acc;

      const idStr = matchedBug._id.toString();
      if (seenIds.has(idStr)) return acc;
      seenIds.add(idStr);

      acc.push({
        _id: matchedBug._id,
        title: matchedBug.title,
        status: matchedBug.status,
        priority: matchedBug.priority,
        similarity: match.similarity,
        reason: match.reason,
      });
      return acc;
    }, []);

    return res.json({ duplicates });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const summarizeBugDescription = async (req, res) => {
  try {
    const { title = '', description = '' } = req.body || {};
    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    const trimmedDescription = typeof description === 'string' ? description.trim() : '';

    if (!trimmedDescription) {
      return res.status(400).json({ message: 'Bug description is required.' });
    }

    const summary = await summarizeBug(trimmedTitle, trimmedDescription);
    return res.json({ summary });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    
    const bug = await Bug.findById(id);
    if (!bug) return res.status(404).json({ message: 'Bug not found' });
    
    if (bug.organizationId.toString() !== req.user.organizationId.toString()) {
        return res.status(403).json({ message: 'Unauthorized across organizations' });
    }

    // Add the new comment to the array
    bug.comments.push({
      text,
      createdBy: req.user._id
    });

    await bug.save();

    // Send back the bug with the updated comments and user names
    const updatedBug = await populateBugDetails(Bug.findById(id));
      
    res.json(updatedBug);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getBugs,
  createBug,
  updateBug,
  deleteBug,
  analyzeBug,
  checkDuplicates,
  summarizeBugDescription,
  addComment,
};