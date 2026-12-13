export interface EnvConfig {
  gasWebAppUrl: string;
  gasApiSecret: string;
  sessionSecret: string;
  nodeEnv: string;
}

export interface EnvDiagnostics {
  configured: boolean;
  hasGasUrl: boolean;
  hasGasSecret: boolean;
  hasSessionSecret: boolean;
  gasUrlValid: boolean;
  gasUrlMessage: string;
}

const ALLOWED_GAS_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

export function validateGasWebAppUrl(rawUrl: string): { valid: boolean; reason: string; normalizedUrl: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, reason: 'GAS_WEB_APP_URL belum diatur.', normalizedUrl: '' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        reason: 'GAS_WEB_APP_URL harus menggunakan protokol https://.',
        normalizedUrl: '',
      };
    }
    if (!ALLOWED_GAS_HOSTS.has(parsed.hostname)) {
      return {
        valid: false,
        reason: 'GAS_WEB_APP_URL harus mengarah ke domain resmi script.google.com.',
        normalizedUrl: '',
      };
    }
    return { valid: true, reason: 'OK', normalizedUrl: parsed.toString() };
  } catch {
    return {
      valid: false,
      reason: 'Format GAS_WEB_APP_URL tidak valid.',
      normalizedUrl: '',
    };
  }
}

export function getEnvConfig(): EnvConfig {
  return {
    gasWebAppUrl: String(process.env.GAS_WEB_APP_URL || '').trim(),
    gasApiSecret: String(process.env.GAS_API_SECRET || '').trim(),
    sessionSecret: String(process.env.SESSION_SECRET || '').trim(),
    nodeEnv: String(process.env.NODE_ENV || 'development').trim(),
  };
}

export function getConfigurationDiagnostics(): EnvDiagnostics {
  const env = getEnvConfig();
  const hasGasUrl = Boolean(env.gasWebAppUrl);
  const hasGasSecret = Boolean(env.gasApiSecret);
  const hasSessionSecret = Boolean(env.sessionSecret);
  const urlCheck = validateGasWebAppUrl(env.gasWebAppUrl);

  return {
    configured: hasGasUrl && hasGasSecret && urlCheck.valid,
    hasGasUrl,
    hasGasSecret,
    hasSessionSecret,
    gasUrlValid: urlCheck.valid,
    gasUrlMessage: urlCheck.reason,
  };
}
