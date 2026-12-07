const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;

  // Check if the request has an Authorization header that starts with 'Bearer'
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // 1. Get the token out of the header
      token = req.headers.authorization.split(' ')[1];

      // 2. Decrypt the token using our secret key
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret123');

      // 3. Find the user in the database and attach them to req.user (excluding password)
      req.user = await User.findById(decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, user not found' });
      }

      if (!req.user.organizationId) {
        return res.status(403).json({ message: 'You are no longer a member of this workspace.' });
      }

      // 4. Move on to the actual controller function
      return next();
    } catch (error) {
      console.error("Auth Error:", error.message);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};

module.exports = { protect };