import { handle } from 'hono/vercel';
import app from '../src/app.mjs';

export default handle(app);
