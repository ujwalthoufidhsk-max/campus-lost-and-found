const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'sai_university_lost_and_found_super_secret_key_2026';

if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === 'production') {
    // Refuse to run in production with a secret that is public in the repository.
    throw new Error('JWT_SECRET must be set in production. Refusing to start with the development default.');
  }
  console.warn('[WARNING] JWT_SECRET is not set in .env - using an insecure development default.');
}

/**
 * Verifies the Bearer JWT token from the Authorization header
 * and attaches the decoded user payload to req.user.
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Authentication token is missing.'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token. Please log in again.'
    });
  }
}

/**
 * Restricts route access exclusively to users with role === 'admin'.
 * Must be chained after authenticateToken.
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Administrator privileges are required for this action.'
    });
  }
  next();
}

module.exports = {
  authenticateToken,
  requireAdmin,
  JWT_SECRET
};
