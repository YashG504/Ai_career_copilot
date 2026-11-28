import type { Options } from 'swagger-jsdoc';

export const swaggerOptions: Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'AI Career Copilot API',
      version: '1.0.0',
      description: 'AI Career Copilot API documentation',
      contact: {
        name: 'AI Career Copilot',
        email: 'support@aicareercopilot.com',
      },
    },
    servers: [
      {
        url: 'http://localhost:5000',
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter your JWT token',
        },
      },
      schemas: {
        SuccessResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: 'Operation successful' },
            data: { type: 'object', nullable: true },
          },
          required: ['success', 'message'],
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string', example: 'Error description' },
          },
          required: ['success', 'message'],
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
    tags: [
      { name: 'Auth', description: 'User authentication' },
      { name: 'Profile', description: 'User profile management' },
      { name: 'Resume', description: 'Resume management' },
      { name: 'Interview', description: 'AI mock interviews' },
      { name: 'JobMatch', description: 'Job matching' },
      { name: 'JobApplication', description: 'Job applications' },
      { name: 'SkillGap', description: 'Skill gap analysis' },
      { name: 'LearningPath', description: 'Learning paths' },
      { name: 'Portfolio', description: 'Portfolio analysis' },
      { name: 'CoverLetter', description: 'Cover letters' },
      { name: 'Analytics', description: 'Analytics' },
      { name: 'Notifications', description: 'Notifications' },
      { name: 'Admin', description: 'Admin routes' },
      { name: 'AI Jobs', description: 'Async AI jobs' },
    ],
  },
  apis: [],
};