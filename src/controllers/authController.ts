// Watchman-NG Backend - Auth Controller
import { Response } from 'express';
import bcrypt from 'bcrypt';
import { query, queryOne } from '../db/pool';
import { generateToken, AuthRequest } from '../middleware/auth';

interface User {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: 'admin' | 'analyst';
  is_active: boolean;
  last_login: Date | null;
}

// Login
export async function login(req: AuthRequest, res: Response) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password required' });
    }

    const user = await queryOne<User>('SELECT * FROM users WHERE email = $1', [email]);

    if (!user || !user.is_active) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);

    if (!validPassword) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // Update last login
    await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    const token = generateToken({ id: user.id, email: user.email, role: user.role });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role
        }
      }
    });
  } catch (err: any) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Get current user
export async function getCurrentUser(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Not authenticated' });
    }

    const user = await queryOne<User>('SELECT * FROM users WHERE id = $1', [req.user.id]);

    if (!user || !user.is_active) {
      return res.status(401).json({ success: false, error: 'User not found' });
    }

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role
      }
    });
  } catch (err: any) {
    console.error('Get user error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}

// Register (admin only - for creating new users)
export async function register(req: AuthRequest, res: Response) {
  try {
    const { email, password, full_name, role } = req.body;

    if (!email || !password || !full_name) {
      return res.status(400).json({ success: false, error: 'Missing required fields' });
    }

    // Check if user exists
    const existing = await queryOne('SELECT id FROM users WHERE email = $1', [email]);
    if (existing) {
      return res.status(400).json({ success: false, error: 'User already exists' });
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 10);

    const result = await query<User>(
      'INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [email, password_hash, full_name, role || 'analyst']
    );

    res.status(201).json({
      success: true,
      data: {
        id: result[0].id,
        email: result[0].email,
        full_name: result[0].full_name,
        role: result[0].role
      }
    });
  } catch (err: any) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
}
