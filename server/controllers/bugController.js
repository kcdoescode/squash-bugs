const mongoose = require('mongoose');
const Bug = require('../models/Bug');
const User = require('../models/User');
const { analyzeBugAndGenerateTags, suggestBugFix } = require('../utils/aiService');
const cloudinary = require('../config/cloudinary');

const populateBugDetails = (query) =>
  query
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email')
    .populate('comments.createdBy', 'name email');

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
    const { title, description, priority, image, assignedTo } = req.body;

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

    const { value: resolvedAssignee, error: assigneeError } = await resolveAssignedUserId(
      assignedTo,
      req.user.organizationId
    );
    if (assigneeError) {
      return res.status(400).json({ message: assigneeError });
    }

    // 1. Generate Tags using AI
    const tags = await analyzeBugAndGenerateTags(title, description);

    // 2. Upload Image to Cloudinary (If provided)
    let imageUrl = '';
    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image, {
        folder: 'squash_bugs', // Puts it in a neat folder in your Cloudinary account
      });
      imageUrl = uploadResponse.secure_url;
    }

    // 3. Save Bug to MongoDB
    const bug = await Bug.create({
      title,
      description,
      priority,
      imageUrl, // Saving the Cloudinary web link!
      tags, 
      organizationId: req.user.organizationId,
      createdBy: req.user._id,
      assignedTo: resolvedAssignee ?? null
    });

    const populatedBug = await populateBugDetails(Bug.findById(bug._id));
    res.status(201).json(populatedBug);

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

    if (bug.createdBy.toString() !== req.user._id.toString() && req.user.role !== 'Admin') {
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

module.exports = { getBugs, createBug, updateBug, deleteBug, analyzeBug, addComment };