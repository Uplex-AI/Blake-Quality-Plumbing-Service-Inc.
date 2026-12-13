import { handle } from 'hono/cloudflare-pages';
import { app } from '../../worker/app';

export const onRequest = handle(app);
