const express = require('express');
const router = express.Router();
const { signup, login, demoLogin, resetDemo } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// Route incoming traffic to the right functions
router.post('/signup', signup);
router.post('/login', login);
router.post('/demo', demoLogin);
router.post('/demo/reset', protect, resetDemo);

module.exports = router;