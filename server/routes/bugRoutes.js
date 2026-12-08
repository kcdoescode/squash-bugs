const express = require('express');
const router = express.Router();
const {
  getBugs,
  createBug,
  updateBug,
  deleteBug,
  analyzeBug,
  checkDuplicates,
  summarizeBugDescription,
  addComment,
} = require('../controllers/bugController');
const { protect } = require('../middleware/authMiddleware');

// Security Check: Apply the protect middleware to ALL routes in this file
router.use(protect);

// Route to get bugs (No longer needs the orgId in the URL! It gets it from the token)
router.get('/', getBugs);

// Route to create a new bug
router.post('/', createBug);

// Route to get an AI analysis of a bug
router.post('/analyze', analyzeBug);

// Route to check for potential duplicate open bugs using AI
router.post('/check-duplicates', checkDuplicates);

// Route to summarize a bug description using AI
router.post('/summarize', summarizeBugDescription);

// Route to add a comment to a bug
router.post('/:id/comments', addComment);

// Route to update a bug (like changing its status)
router.put('/:id', updateBug);

// Route to delete a bug
router.delete('/:id', deleteBug);

module.exports = router;