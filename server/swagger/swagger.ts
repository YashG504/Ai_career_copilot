import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import type { Express } from 'express';
import { swaggerOptions } from './swaggerOptions';
import { swaggerPaths } from './paths';

// Merge paths into the swagger definition
swaggerOptions.definition!.paths = swaggerPaths;

// Generate the Swagger spec
export const swaggerSpec = swaggerJsdoc(swaggerOptions);

/**
 * Setup Swagger UI middleware
 * @param app - Express application instance
 * @param path - URL path to serve Swagger UI (default: /api-docs)
 */
export const setupSwagger = (app: Express, path: string = '/api-docs'): void => {
  app.use(path, swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    explorer: true,
    customCss: '.swagger-ui .topbar { background-color: #6366f1; }',
    customSiteTitle: 'AI Career Copilot API Documentation',
  }));
  console.log(`📚 Swagger UI available at ${path}`);
};
