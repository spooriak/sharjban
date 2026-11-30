// Provider-agnostic SMS interface. The default "log" driver does NOT send real SMS;
// configure SMS_PROVIDER + credentials and add a driver (e.g. Kavenegar) to enable delivery.
export interface SmsProvider {
  readonly name: string;
  readonly delivers: boolean;
  send(to: string, text: string): Promise<{ ok: boolean; id?: string; error?: string }>;
}

const logDriver: SmsProvider = {
  name: "log",
  delivers: false,
  async send(to, text) {
    if (process.env.NODE_ENV !== "test") console.info(`[sms:log] to=${to.slice(0, 4)}***${to.slice(-2)} len=${text.length}`);
    return { ok: true, id: "log" };
  },
};

export function smsProvider(): SmsProvider {
  switch (process.env.SMS_PROVIDER ?? "log") {
    default:
      return logDriver;
  }
}
