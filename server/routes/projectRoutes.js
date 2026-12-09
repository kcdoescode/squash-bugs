const express = require('express');
const router = express.Router();
const {
  getProjects,
  createProject,
  regenerateProjectKey,
  deleteProject,
} = require('../controllers/projectController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/', getProjects);
router.post('/', createProject);
router.post('/:id/regenerate-key', regenerateProjectKey);
router.delete('/:id', deleteProject);

module.exports = router;
