import { loginSchema, registerSchema } from '../validators/authValidator.js';
import { validate } from '../validators/validate.js';
import { signLocalToken } from '../lib/localAuth.js';
import { HttpError } from '../utils/httpError.js';

export function createAuthController({ userService, jwtSecret, nameClaim = 'name' }) {
  function issue(user) {
    if (!jwtSecret) {
      throw new HttpError(503, 'AUTH_NOT_CONFIGURED', 'Local auth is not configured (JWT_SECRET missing)');
    }
    const token = signLocalToken(
      { sub: user.id, [nameClaim]: user.name, email: user.email, provider: 'local' },
      jwtSecret,
    );
    return {
      token,
      user: { id: user.id, name: user.name, role: user.role, email: user.email },
    };
  }

  return {
    async register(req, res) {
      const { name, email, password } = validate(registerSchema, req.body);
      const user = await userService.registerLocal({ name, email, password });
      res.status(201).json(issue(user));
    },

    async login(req, res) {
      const { email, password } = validate(loginSchema, req.body);
      const user = await userService.verifyLocalLogin({ email, password });
      res.json(issue(user));
    },
  };
}
