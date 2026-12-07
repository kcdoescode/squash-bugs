const express = require('express');
const router = express.Router();
const {
  getOrganizationMembers,
  regenerateInviteCode,
  removeMember,
} = require('../controllers/orgController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/members', getOrganizationMembers);
router.post('/regenerate-code', regenerateInviteCode);
router.delete('/members/:memberId', removeMember);

module.exports = router;
