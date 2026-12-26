import 'server-only';

/** The agent built in Sarvam Voice Agents. Null until all of its IDs are set. */
export function voiceAgent() {
  const { SARVAM_VOICE_ORG_ID: org, SARVAM_VOICE_WORKSPACE_ID: workspace, SARVAM_VOICE_APP_ID: app } = process.env;
  const key = process.env.SARVAM_VOICE_API_KEY || process.env.SARVAM_API_KEY;
  return org && workspace && app && key ? { org, workspace, app, key } : null;
}
