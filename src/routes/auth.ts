import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { OTP } from '../models/OTP';
import { User } from '../models/User';
import { generateNumericCode, hashCode, verifyCode, sendEmailMock } from '../utils/otp';
import jwt from 'jsonwebtoken';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

// Toggle-able rate limiters
const rateLimitEnabled = (process.env.RATE_LIMIT_ENABLED || 'true').toLowerCase() === 'true';

// Per-IP limiter (applies to all auth routes)
const ipLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_IP_WINDOW_MS || 60_000),
  max: Number(process.env.RATE_LIMIT_IP_MAX || 60),
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => !rateLimitEnabled,
});

router.use(ipLimiter);

// In-memory per-email limiter (simple stub). Resets on process restart.
type EmailCounter = { count: number; resetAt: number };
const emailCounters = new Map<string, EmailCounter>();
const emailWindowMs = Number(process.env.RATE_LIMIT_EMAIL_WINDOW_MS || 10 * 60_000);
const emailMax = Number(process.env.RATE_LIMIT_EMAIL_MAX || 10);

function checkEmailRateLimit(email: string): boolean {
  if (!rateLimitEnabled) return true;
  const now = Date.now();
  const rec = emailCounters.get(email);
  if (!rec || now > rec.resetAt) {
    emailCounters.set(email, { count: 1, resetAt: now + emailWindowMs });
    return true;
  }
  if (rec.count >= emailMax) return false;
  rec.count += 1;
  return true;
}

router.post('/request-otp', async (req: Request, res: Response) => {
  try {
    const emailRaw = String(req.body?.email || '').trim().toLowerCase();
    const type = (req.body?.type === 'signup' ? 'signup' : 'login') as 'login' | 'signup';

    if (!emailRaw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      // Always return generic success to prevent enumeration
      return res.status(200).json({ success: true });
    }

    if (!checkEmailRateLimit(emailRaw)) {
      // Generic success to avoid leaking rate limit status per email
      return res.status(200).json({ success: true });
    }

    const code = generateNumericCode(6);
    const codeHash = await hashCode(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await OTP.create({
      email: emailRaw,
      codeHash,
      type,
      expiresAt,
      used: false,
    });

    await sendEmailMock(
      emailRaw,
      `Your AuthCore OTP`,
      `Your OTP code is ${code}. It expires in 10 minutes.`
    );

    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(200).json({ success: true }); // Keep generic
  }
});

router.post('/verify-otp', async (req: Request, res: Response) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const type = (req.body?.type === 'signup' ? 'signup' : 'login') as 'login' | 'signup';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !code) {
      return res.status(400).json({ error: 'Invalid or expired code' });
    }

    const otp = await OTP.findOne({
      email,
      type,
      used: false,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .exec();

    if (!otp) {
      return res.status(400).json({ error: 'Invalid or expired code' });
    }

    const isValid = await verifyCode(otp.codeHash, code);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid or expired code' });
    }

    otp.used = true;
    await otp.save();

    let user = await User.findOne({ email }).exec();
    if (!user) {
      user = await User.create({ email, isEmailVerified: true });
    } else if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      await user.save();
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ error: 'Server misconfiguration' });
    }

    const accessToken = jwt.sign({ sub: user.id }, secret, { expiresIn: '30m' });

    return res.status(200).json({
      accessToken,
      user: { id: user.id, email: user.email, isEmailVerified: user.isEmailVerified },
    });
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const user = await User.findById(userId).exec();
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    return res.status(200).json({ id: user.id, email: user.email, isEmailVerified: user.isEmailVerified });
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;


