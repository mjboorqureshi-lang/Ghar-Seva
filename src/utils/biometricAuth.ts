import { BiometricEnrollment } from './sessionIds';

function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const pad = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

export function isBiometricIframeBlockedError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('publickey-credentials') ||
    msg.includes('not enabled in this document') ||
    msg.includes('securityerror')
  );
}

async function fetchServerChallenge(): Promise<string> {
  const res = await fetch('/api/worker/biometric/challenge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    throw new Error('Unable to start biometric challenge.');
  }
  const data = (await res.json()) as { challenge?: string };
  if (!data.challenge) {
    throw new Error('Missing biometric challenge.');
  }
  return data.challenge;
}

export async function enrollWorkerBiometric(
  karigarId: string,
  displayLabel: string
): Promise<BiometricEnrollment> {
  if (!isWebAuthnSupported()) {
    throw new Error('Biometric fingerprint is not supported on this browser.');
  }

  const challengeStr = await fetchServerChallenge();
  const challengeBytes = base64UrlToUint8Array(challengeStr);
  const userIdBytes = new TextEncoder().encode(karigarId).slice(0, 64);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: challengeBytes.buffer as ArrayBuffer,
      rp: {
        name: 'Ghar Seva Mansehra',
        id: window.location.hostname,
      },
      user: {
        id: userIdBytes.buffer as ArrayBuffer,
        name: karigarId,
        displayName: displayLabel || 'Ghar Seva Technician',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Fingerprint enrollment was cancelled.');
  }

  return {
    karigarId,
    credentialId: bufferToBase64Url(credential.rawId),
    enrolledAtMs: Date.now(),
  };
}

export async function authenticateWorkerBiometric(
  enrollment: BiometricEnrollment
): Promise<boolean> {
  if (!isWebAuthnSupported()) {
    throw new Error('Biometric fingerprint is not supported on this browser.');
  }

  const challengeStr = await fetchServerChallenge();
  const challengeBytes = base64UrlToUint8Array(challengeStr);
  const credIdBytes = base64UrlToUint8Array(enrollment.credentialId);

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: challengeBytes.buffer as ArrayBuffer,
      rpId: window.location.hostname,
      allowCredentials: [
        {
          type: 'public-key',
          id: credIdBytes.buffer as ArrayBuffer,
        },
      ],
      userVerification: 'required',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('Fingerprint verification was cancelled.');
  }

  const response = assertion.response as AuthenticatorAssertionResponse;
  const clientDataB64 = bufferToBase64Url(response.clientDataJSON);

  const verifyRes = await fetch('/api/worker/biometric/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      challenge: challengeStr,
      credentialId: enrollment.credentialId,
      clientDataJSON: clientDataB64,
    }),
  });

  if (!verifyRes.ok) {
    const data = (await verifyRes.json()) as { error?: string };
    throw new Error(data.error || 'Biometric verification failed.');
  }

  return true;
}
