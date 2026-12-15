import { ref, onUnmounted } from 'vue';
import { buildTelegramBridgeAssertionJson } from '../crypto/webauthn.ts';

/**
 * Shared composable enabling Telegram Bot Guard 1-click 2FA approval inside
 * Bitwarden WebAuthn connector pages (Mobile & Fallback Extension/Desktop).
 */
export function useTelegramWebAuthnBridge(onApproved: (assertionJson: string) => void) {
  const telegramAvailable = ref(false);
  const telegramPending = ref(false);
  const telegramPin = ref<string | null>(null);
  const telegramError = ref('');

  let pollTimer: number | null = null;
  let challengeB64: string | null = null;

  function stopPolling() {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  async function checkAvailability(rawChallenge: string | null) {
    challengeB64 = rawChallenge;
    telegramAvailable.value = false;
    if (!rawChallenge) return;
    try {
      const res = await fetch('/api/novus/telegram/2fa/webauthn-bridge/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challenge: rawChallenge }),
      });
      if (!res.ok) return;
      const data = await res.json();
      telegramAvailable.value = !!data?.telegramAvailable;
    } catch {
      telegramAvailable.value = false;
    }
  }

  async function startApproval(deviceName?: string) {
    if (!challengeB64 || telegramPending.value) return;
    telegramError.value = '';
    telegramPin.value = null;
    telegramPending.value = true;
    stopPolling();

    try {
      const res = await fetch('/api/novus/telegram/2fa/webauthn-bridge/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge: challengeB64,
          deviceName: deviceName || navigator.userAgent.slice(0, 80),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload?.ErrorModel?.Message || payload?.message || 'Telegram 2FA request failed');
      }

      const challengeId = payload.challengeId as string;
      const pollSecret = payload.pollSecret as string;
      telegramPin.value = (payload.pinCode as string) || null;

      pollTimer = window.setInterval(async () => {
        try {
          const pollRes = await fetch('/api/novus/telegram/2fa/poll', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ challengeId, pollSecret }),
          });
          if (!pollRes.ok) return;
          const pollData = await pollRes.json();
          if (pollData.status === 'approved' && pollData.grantToken) {
            stopPolling();
            telegramPending.value = false;
            telegramPin.value = null;
            onApproved(buildTelegramBridgeAssertionJson(pollData.grantToken));
          } else if (pollData.status === 'rejected' || pollData.status === 'expired') {
            stopPolling();
            telegramPending.value = false;
            telegramPin.value = null;
            telegramError.value =
              pollData.status === 'rejected'
                ? 'Вход отклонён в Telegram.'
                : 'Время ожидания подтверждения в Telegram истекло.';
          }
        } catch {
          // Ignore transient network hiccups during polling
        }
      }, 1500);
    } catch (err: any) {
      telegramPending.value = false;
      telegramError.value = err?.message || 'Не удалось отправить запрос в Telegram';
    }
  }

  onUnmounted(stopPolling);

  return {
    telegramAvailable,
    telegramPending,
    telegramPin,
    telegramError,
    checkAvailability,
    startApproval,
    stopPolling,
  };
}
