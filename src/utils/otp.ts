import * as argon2 from 'argon2';

export function generateNumericCode(length: number = 6): string {
  const max = Math.pow(10, length);
  const num = Math.floor(Math.random() * max);
  return num.toString().padStart(length, '0');
}

export async function hashCode(code: string): Promise<string> {
  return argon2.hash(code, { type: argon2.argon2id });
}

export async function verifyCode(hash: string, code: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, code);
  } catch {
    return false;
  }
}

// Replace this with a real email provider like SendGrid/Mailgun in production.
// Integration point: call your provider SDK/API here and remove console.log.
export async function sendEmailMock(email: string, subject: string, text: string): Promise<void> {
  // eslint-disable-next-line no-console
  console.log(`[EMAIL MOCK] To: ${email} | Subject: ${subject} | Body: ${text}`);
}


