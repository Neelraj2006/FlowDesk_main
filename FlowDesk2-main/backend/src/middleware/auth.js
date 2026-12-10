import jwt from 'jsonwebtoken';
export const COOKIE = 'fd_token';
export const sign = (u) => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
export function optionalAuth(req, _res, next) {
  const t = req.cookies?.[COOKIE];
  if (t) { try { req.user = jwt.verify(t, process.env.JWT_SECRET); } catch { /* ignore */ } }
  next();
}
export const requireAuth = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ ok: false, error: 'Not authenticated' });
  if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ ok: false, error: 'Forbidden' });
  next();
};

export const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 864e5 };
