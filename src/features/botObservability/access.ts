// Who may open the Bot health page. The CMS API enforces the same key (BotObservabilityController, CMS database script 56).
export const BOT_HEALTH_VIEW = 'bot-observability.view';

export const canViewBotHealth = (perms: string[]): boolean => perms.includes(BOT_HEALTH_VIEW);
