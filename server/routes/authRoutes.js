const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('../config/supabase');
const { authenticateToken, JWT_SECRET } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * Helper to generate signed JWT for a user record
 */
function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * POST /api/auth/register
 * Registers a new student account
 */
router.post('/register', async (req, res, next) => {
  try {
    const { full_name, email, password, student_id, phone } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email address, and password are required.'
      });
    }

    if (typeof full_name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ success: false, message: 'Name, email and password must be text.' });
    }

    if (!full_name.trim() || full_name.trim().length > 120) {
      return res.status(400).json({ success: false, message: 'Full name must be between 1 and 120 characters.' });
    }

    if (student_id !== undefined && student_id !== null && student_id !== '' &&
        (typeof student_id !== 'string' || student_id.trim().length > 40)) {
      return res.status(400).json({ success: false, message: 'Student ID must be 40 characters or fewer.' });
    }

    if (phone !== undefined && phone !== null && phone !== '' &&
        (typeof phone !== 'string' || phone.trim().length > 25)) {
      return res.status(400).json({ success: false, message: 'Phone number must be 25 characters or fewer.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.'
      });
    }

    // Check if email already exists
    const { data: existingUser, error: lookupError } = await supabase
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (lookupError) throw lookupError;

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const { data: createdUser, error: insertError } = await supabase
      .from('users')
      .insert([
        {
          full_name: full_name.trim(),
          email: normalizedEmail,
          password_hash,
          student_id: student_id ? student_id.trim() : null,
          phone: phone ? phone.trim() : null,
          role: 'student'
        }
      ])
      .select('id, full_name, email, student_id, phone, role, created_at')
      .single();

    if (insertError) {
      // Race between the existence check above and the insert itself
      if (insertError.code === '23505' || /duplicate key/i.test(insertError.message || '')) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email address already exists.'
        });
      }
      throw insertError;
    }

    const token = generateToken(createdUser);

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: createdUser
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/login
 * Authenticates an existing student or admin user
 */
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, full_name, email, password_hash, student_id, phone, role, created_at')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error) throw error;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const token = generateToken(user);
    const { password_hash, ...safeUser } = user;

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: safeUser
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/auth/me
 * Returns current authenticated user profile
 */
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('id, full_name, email, student_id, phone, role, created_at')
      .eq('id', req.user.id)
      .single();

    if (error || !user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not found.'
      });
    }

    return res.status(200).json({
      success: true,
      user
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
