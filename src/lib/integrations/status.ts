import { sendyConfigured } from "./sendy";
import { zoomConfigured } from "./zoom";
import { slackConfigured } from "./slack";
import { kyuConfigured, kyuProvider } from "./kyu";
import { payoutProvider, payoutsConfigured } from "./payouts";
import { bufferConfigured, bufferKeyEntries } from "./buffer";

export function integrationsStatus() {
  return {
    sendy: {
      configured: sendyConfigured(),
      detail: sendyConfigured()
        ? `List ${process.env.SENDY_LIST_ID}`
        : "Set SENDY_URL, SENDY_API_KEY, SENDY_LIST_ID",
    },
    zoom: {
      configured: zoomConfigured(),
      detail: zoomConfigured()
        ? "Server-to-Server OAuth ready"
        : "Set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET",
    },
    buffer: {
      configured: bufferConfigured(),
      detail: bufferConfigured()
        ? `${bufferKeyEntries().length} Buffer login(s) · sync Admin → Social`
        : "Set BUFFER_API_KEY_VF + BUFFER_API_KEY_VF_2 (2 free logins per product)",
    },
    slack: {
      configured: slackConfigured(),
      detail: slackConfigured()
        ? process.env.SLACK_WEBHOOK_URL
          ? "Incoming webhook"
          : "Bot token"
        : "Set SLACK_WEBHOOK_URL or SLACK_BOT_TOKEN + SLACK_CHANNEL_ID",
    },
    kyu: {
      configured: kyuConfigured(),
      provider: kyuProvider(),
      detail:
        kyuProvider() === "manual"
          ? "Manual admin review (set PERSONA_* or SUMSUB_*)"
          : `Provider: ${kyuProvider()}`,
    },
    payouts: {
      configured: payoutsConfigured(),
      provider: payoutProvider(),
      detail:
        payoutProvider() === "manual"
          ? "Manual bank batch + Mark paid (set STRIPE_SECRET_KEY or WISE_*)"
          : `Provider: ${payoutProvider()}`,
    },
  };
}
