import 'dotenv/config';
import express from 'express';
import serverless from 'serverless-http';
import type { Handler, HandlerResponse } from '@netlify/functions';
import { createApiRouter } from '../../server/routes.ts';

const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

const apiRouter = createApiRouter();
app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);
app.use('/', apiRouter);

const serverlessHandler = serverless(app);

export const handler: Handler = async (event, context): Promise<HandlerResponse> => {
  const result = await serverlessHandler(event, context);
  return (result || { statusCode: 500, body: '' }) as HandlerResponse;
};
