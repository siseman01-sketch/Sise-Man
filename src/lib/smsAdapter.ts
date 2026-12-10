export interface SmsSendResult {
  mode: 'live' | 'sandbox';
  delivered: boolean;
  providerName: string;
  sandboxCode?: string;
}

/**
 * SMS Gateway Adapter for Ethiopian OTP delivery (e.g. AfroMessage / Twilio).
 * Uses live HTTP dispatch when SMS_PROVIDER_URL + SMS_API_KEY are configured;
 * otherwise runs transparently in sandbox test mode without pretending to hit a live carrier.
 */
export async function sendOtpSms(
  phone: string,
  code: string,
  lang: 'am' | 'en'
): Promise<SmsSendResult> {
  const providerUrl = process.env.SMS_PROVIDER_URL?.trim();
  const apiKey = process.env.SMS_API_KEY?.trim();

  if (providerUrl && apiKey) {
    const message =
      lang === 'am'
        ? `የማረጋገጫ ኮድዎ ${code} ነው። ለ5 ደቂቃ ያገለግላል።`
        : `Your verification code is ${code}. Valid for 5 minutes.`;

    const response = await fetch(providerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ to: phone, message }),
    });

    if (!response.ok) {
      throw new Error(`SMS provider returned status ${response.status}`);
    }

    return {
      mode: 'live',
      delivered: true,
      providerName: 'Configured SMS Gateway',
    };
  }

  return {
    mode: 'sandbox',
    delivered: true,
    providerName: 'Sandbox SMS Adapter',
    sandboxCode: code,
  };
}
