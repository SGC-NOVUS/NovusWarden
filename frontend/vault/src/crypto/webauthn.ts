// Bitwarden-compatible WebAuthn / FIDO2 helper utilities
// Used by both the standalone /webauthn-fallback-connector.html extension bridge
// and native WebAuthn 2FA inside NovusWarden Web Vault.

import type { SupportedLocale } from '@shared/i18n.ts';

export function getQueryParam(
  name: string,
  url = typeof window !== 'undefined' ? window.location.href : ''
): string | null {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp('[?&]' + escaped + '(=([^&#]*)|&|#|$)');
  const results = regex.exec(url);
  if (!results) return null;
  if (!results[2]) return '';
  return decodeURIComponent(results[2].replace(/\+/g, ' '));
}

export function base64DecodeUtf8(raw: string, spaceAsPlus = false): string {
  let str = spaceAsPlus ? raw.replace(/ /g, '+') : raw;
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (str.length % 4)) % 4;
  if (padLen) {
    str += '='.repeat(padLen);
  }
  const binary = atob(str);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}

function base64UrlToUint8Array(value: string): Uint8Array {
  let b64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (b64.length % 4)) % 4;
  if (padLen) {
    b64 += '='.repeat(padLen);
  }
  const binary = atob(b64);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function coerceToBase64Url(input: ArrayBuffer | Uint8Array | number[] | string): string {
  let bytes: Uint8Array | null = null;
  if (Array.isArray(input)) {
    bytes = Uint8Array.from(input);
  } else if (input instanceof ArrayBuffer) {
    bytes = new Uint8Array(input);
  } else if (input instanceof Uint8Array) {
    bytes = input;
  }

  let b64: string;
  if (bytes) {
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    b64 = globalThis.btoa(binary);
  } else if (typeof input === 'string') {
    b64 = input;
  } else {
    throw new Error('Could not coerce value to Base64URL string');
  }

  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=*$/g, '');
}

/**
 * Parses Bitwarden/Vaultwarden WebAuthn PublicKeyCredentialRequestOptions
 * (either JSON string or already-parsed object) into browser-ready binary fields.
 */
export function parseWebauthnRequestOptions(
  raw: string | Record<string, any>
): PublicKeyCredentialRequestOptions {
  const parsed: Record<string, any> =
    typeof raw === 'string' ? JSON.parse(raw) : JSON.parse(JSON.stringify(raw));

  if (!parsed || typeof parsed.challenge !== 'string') {
    throw new Error('Missing WebAuthn challenge');
  }

  parsed.challenge = base64UrlToUint8Array(parsed.challenge);

  if (Array.isArray(parsed.allowCredentials)) {
    parsed.allowCredentials = parsed.allowCredentials.map((item: any) => ({
      ...item,
      id: typeof item.id === 'string' ? base64UrlToUint8Array(item.id) : item.id,
    }));
  }

  return parsed as PublicKeyCredentialRequestOptions;
}

/**
 * Serializes a browser PublicKeyCredential assertion into the exact JSON format
 * expected by Bitwarden clients and NovusWarden /identity/connect/token.
 */
export function buildWebauthnAssertionJson(assertedCredential: PublicKeyCredential): string {
  const response = assertedCredential.response as AuthenticatorAssertionResponse;
  const authData = new Uint8Array(response.authenticatorData);
  const clientDataJSON = new Uint8Array(response.clientDataJSON);
  const rawId = new Uint8Array(assertedCredential.rawId);
  const sig = new Uint8Array(response.signature);

  const payload = {
    id: assertedCredential.id,
    rawId: coerceToBase64Url(rawId),
    type: assertedCredential.type,
    extensions:
      typeof assertedCredential.getClientExtensionResults === 'function'
        ? assertedCredential.getClientExtensionResults()
        : {},
    response: {
      authenticatorData: coerceToBase64Url(authData),
      clientDataJson: coerceToBase64Url(clientDataJSON),
      signature: coerceToBase64Url(sig),
    },
  };

  return JSON.stringify(payload);
}

/**
 * Extracts the raw Base64URL WebAuthn challenge string from Bitwarden WebAuthn request JSON.
 */
export function extractWebauthnChallengeB64(raw: string | Record<string, any>): string | null {
  try {
    const parsed: Record<string, any> = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return typeof parsed?.challenge === 'string' && parsed.challenge.trim() ? parsed.challenge.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Wraps an approved NovusWarden Telegram 1-click grant token into a WebAuthn assertion JSON
 * accepted by Bitwarden Mobile/Desktop/Extension clients and validated by validate_webauthn_login().
 */
export function buildTelegramBridgeAssertionJson(grantToken: string): string {
  const markerB64 = coerceToBase64Url(new TextEncoder().encode('novus-telegram-2fa'));
  const grantB64 = coerceToBase64Url(new TextEncoder().encode(grantToken));
  return JSON.stringify({
    id: 'novus-telegram-2fa',
    rawId: markerB64,
    type: 'public-key',
    extensions: {},
    novusTelegramGrant: grantToken,
    response: {
      authenticatorData: markerB64,
      clientDataJson: markerB64,
      signature: grantB64,
    },
  });
}

/**
 * Parses server PublicKeyCredentialCreationOptions (from /api/two-factor/get-webauthn-challenge)
 * into browser-ready binary fields for navigator.credentials.create().
 */
export function parseWebauthnCreationOptions(
  raw: Record<string, any>
): PublicKeyCredentialCreationOptions {
  const parsed: Record<string, any> = JSON.parse(JSON.stringify(raw));
  if (!parsed || typeof parsed.challenge !== 'string') {
    throw new Error('Missing WebAuthn registration challenge');
  }
  parsed.challenge = base64UrlToUint8Array(parsed.challenge);
  if (parsed.user && typeof parsed.user.id === 'string') {
    parsed.user.id = base64UrlToUint8Array(parsed.user.id);
  }
  if (Array.isArray(parsed.excludeCredentials)) {
    parsed.excludeCredentials = parsed.excludeCredentials.map((item: any) => ({
      ...item,
      id: typeof item.id === 'string' ? base64UrlToUint8Array(item.id) : item.id,
    }));
  }
  return parsed as PublicKeyCredentialCreationOptions;
}

/**
 * Serializes a newly created WebAuthn credential into the exact `deviceResponse`
 * object expected by NovusWarden POST /api/two-factor/webauthn.
 */
export function buildWebauthnAttestationPayload(createdCredential: PublicKeyCredential): {
  id: string;
  rawId: string;
  type: string;
  response: {
    attestationObject: string;
    clientDataJson: string;
  };
} {
  const response = createdCredential.response as AuthenticatorAttestationResponse;
  return {
    id: createdCredential.id,
    rawId: coerceToBase64Url(new Uint8Array(createdCredential.rawId)),
    type: createdCredential.type,
    response: {
      attestationObject: coerceToBase64Url(new Uint8Array(response.attestationObject)),
      clientDataJson: coerceToBase64Url(new Uint8Array(response.clientDataJSON)),
    },
  };
}

const ALLOWED_POSTMESSAGE_PROTOCOLS = new Set([
  'https:',
  'http:',
  'chrome-extension:',
  'moz-extension:',
  'safari-web-extension:',
]);

export function resolveConnectorPostMessageOrigin(parentUrl: string | null): string | null {
  if (!parentUrl) return null;
  try {
    const parsed = new URL(parentUrl);
    if (parsed.protocol === 'file:') {
      return parentUrl;
    }
    if (!ALLOWED_POSTMESSAGE_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.origin && parsed.origin !== 'null' ? parsed.origin : null;
  } catch {
    return null;
  }
}

export function buildMobileDeeplinkUri(kind: 'duo' | 'webauthn'): string {
  const scheme = (getQueryParam('deeplinkScheme') || '').toLowerCase();
  const path = `${kind}-callback`;
  if (scheme === 'https') {
    return `${window.location.origin}/${path}`;
  }
  return `bitwarden://${path}`;
}

const ALLOWED_CALLBACK_PROTOCOLS = new Set([
  'https:',
  'bitwarden:',
  'novuswarden:',
  'chrome-extension:',
  'moz-extension:',
  'safari-web-extension:',
]);

export function isSafeWebauthnCallbackUri(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password) {
      return false;
    }
    if (parsed.protocol === 'http:') {
      return (
        parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === '[::1]'
      );
    }
    return ALLOWED_CALLBACK_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function resolveWebauthnCallbackUri(dataObj: {
  callbackUri?: string;
  mobile?: boolean;
}): string | null {
  if (typeof dataObj.callbackUri === 'string' && dataObj.callbackUri.trim()) {
    const candidate = dataObj.callbackUri.trim();
    return isSafeWebauthnCallbackUri(candidate) ? candidate : null;
  }
  if (dataObj.mobile) {
    return buildMobileDeeplinkUri('webauthn');
  }
  return null;
}

export function formatWebauthnError(err: unknown, locale: SupportedLocale): string {
  const name = (err as any)?.name || '';
  const msg = (err as any)?.message || (typeof err === 'string' ? err : '');

  if (name === 'NotAllowedError') {
    if (locale === 'uk') {
      return 'Операцію скасовано або час очікування ключа безпеки вичерпано. Спробуйте ще раз.';
    }
    if (locale === 'en') {
      return 'Operation was cancelled or timed out while waiting for your security key. Please try again.';
    }
    return 'Операция отменена или истекло время ожидания ключа безопасности. Попробуйте ещё раз.';
  }

  if (name === 'InvalidStateError') {
    if (locale === 'uk') {
      return 'Цей ключ безпеки не відповідає зареєстрованим ключам акаунта.';
    }
    if (locale === 'en') {
      return 'This security key does not match any key registered to your account.';
    }
    return 'Этот ключ безопасности не соответствует зарегистрированным ключам аккаунта.';
  }

  if (name === 'SecurityError') {
    if (locale === 'uk') {
      return 'Помилка безпеки домену WebAuthn (перевірте HTTPS та адресу сервера).';
    }
    if (locale === 'en') {
      return 'WebAuthn domain security error (verify HTTPS and server domain).';
    }
    return 'Ошибка безопасности домена WebAuthn (проверьте HTTPS и адрес сервера).';
  }

  if (msg) return msg;

  if (locale === 'uk') return 'Не вдалося підтвердити ключ безпеки.';
  if (locale === 'en') return 'Failed to verify security key.';
  return 'Не удалось подтвердить ключ безопасности.';
}
