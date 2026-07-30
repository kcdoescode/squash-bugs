const Bug = require('../models/Bug');
const { analyzeBugAndGenerateTags, suggestBugFix } = require('../utils/aiService');

const getBugs = async (req, res) => {
  try {
    // SECURE: We no longer pull orgId from the URL. We use the verified logged-in user.
    const bugs = await Bug.find({ organizationId: req.user.organizationId })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });
    res.json(bugs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createBug = async (req, res) => {
  try {
    // We ignore organizationId and createdBy from req.body now.
    const { title, description, priority } = req.body;

    const tags = await analyzeBugAndGenerateTags(title, description);

    // SECURE: Force the org and creator to match the verified token
    const bug = await Bug.create({
      title,
      description,
      priority,
      tags, 
      organizationId: req.user.organizationId,
      createdBy: req.user._id
    });

    const populatedBug = await Bug.findById(bug._id).populate('createdBy', 'name email');

    res.status(201).json(populatedBug);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateBug = async (req, res) => {
  try {
    const { id } = req.params;
    
    // SECURE: Check if bug exists AND belongs to the user's organization before updating
    const bug = await Bug.findById(id);
    if (!bug) return res.status(404).json({ message: 'Bug not found' });
    if (bug.organizationId.toString() !== req.user.organizationId.toString()) {
        return res.status(403).json({ message: 'Unauthorized across organizations' });
    }

    const updatedBug = await Bug.findByIdAndUpdate(
      id, 
      req.body, 
      { new: true } 
    ).populate('createdBy', 'name email');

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

    // Security Check 1: Must be in the same organization
    if (bug.organizationId.toString() !== req.user.organizationId.toString()) {
      return res.status(403).json({ message: 'Unauthorized across organizations' });
    }

    // Security Check 2: Only the creator OR an Admin can delete the bug
    // SECURE: We no longer trust req.body.userId. We look directly at the decrypted token (req.user).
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

module.exports = { getBugs, createBug, updateBug, deleteBug, analyzeBug };