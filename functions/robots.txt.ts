import { handleRequest } from '../worker/app';

export const onRequest = (context: { request: Request; env: unknown }) => handleRequest(context.request, context.env);
