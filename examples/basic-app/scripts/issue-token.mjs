// Development helper: prints a signed JWT for trying the example API.
// Usage: npm run token -- <userId> <role> [role...]
import jwt from 'jsonwebtoken';

const [sub = 'alice', ...roles] = process.argv.slice(2);
const secret = process.env.JWT_SECRET;
if (!secret) {
  console.error('JWT_SECRET is not set (copy .env.example to .env)');
  process.exit(1);
}

const token = jwt.sign({ roles: roles.length ? roles : ['author'] }, secret, {
  subject: sub,
  issuer: process.env.JWT_ISSUER ?? 'basic-app',
  expiresIn: '1h',
});
console.log(token);
