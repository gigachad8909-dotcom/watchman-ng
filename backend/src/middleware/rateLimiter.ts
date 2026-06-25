import rateLimit from 'express-rate-limit';

export const apiLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '900000'),
  max:      parseInt(process.env.RATE_LIMIT_MAX ?? '200'),
  message:  { success: false, error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders:   false,
});

export const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max:      10,              // max 10 reports per hour per IP
  message:  { success: false, error: 'Too many report submissions. Please wait before submitting again.' },
});
