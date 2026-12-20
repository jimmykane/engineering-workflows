export const clients = {
  codex: { name: 'Codex', binary: 'codex', profile: '.agents/skills', project: '.agents/skills' },
  claude: { name: 'Claude Code', binary: 'claude', profile: '.claude/skills', project: '.claude/skills' },
  antigravity: {
    name: 'Antigravity', binary: process.env.RELEASE_PILOT_AGY || 'agy',
    profile: '.gemini/config/skills', project: '.agents/skills',
  },
};
