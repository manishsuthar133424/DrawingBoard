import type { TeamMember } from '../types';

/**
 * Static application metadata displayed on the About screen.
 */
export const APP_INFO = {
  name: 'Drawing Board',
  version: '1.0.0',
  tagline: 'Sketch freely with smooth strokes, dark & light canvas, and local gallery saving.',
} as const;

/**
 * Project team members displayed on the About screen.
 */
export const TEAM_MEMBERS: readonly TeamMember[] = [
  {
    id: 'manish',
    name: 'Manish',
    rollNumber: '92400527361',
    email: 'manish.suthar133424@marwadiuniversity.ac.in',
    linkedinUrl: 'https://www.linkedin.com/in/manish-suthar-8395b4311/',
  },
  {
    id: 'sandip',
    name: 'Sandip',
    rollNumber: '92400527173',
    email: 'sandip.limbasiya127250@marwadiuniversity.ac.in',
  },
];
