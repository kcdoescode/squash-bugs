const Bug = require('../models/Bug');
const { analyzeBugAndGenerateTags, suggestBugFix } = require('../utils/aiService');
const cloudinary = require('../config/cloudinary');

const getBugs = async (req, res) => {
  try {
    const bugs = await Bug.find({ organizationId: req.user.organizationId })
      .populate('createdBy', 'name email')
      .populate('comments.createdBy', 'name email')
      .sort({ createdAt: -1 });
    res.json(bugs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createBug = async (req, res) => {
  try {
    const { title, description, priority, image } = req.body;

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
      createdBy: req.user._id
    });

    const populatedBug = await Bug.findById(bug._id)
      .populate('createdBy', 'name email')
      .populate('comments.createdBy', 'name email');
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

    const updatedBug = await Bug.findByIdAndUpdate(
      id, 
      req.body, 
      { new: true } 
    )
    .populate('createdBy', 'name email')
    .populate('comments.createdBy', 'name email');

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
    const updatedBug = await Bug.findById(id)
      .populate('createdBy', 'name email')
      .populate('comments.createdBy', 'name email');
      
    res.json(updatedBug);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getBugs, createBug, updateBug, deleteBug, analyzeBug, addComment };