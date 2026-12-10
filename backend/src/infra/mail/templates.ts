import type { OtpPurpose } from '@tripsplit/shared';

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export interface OtpEmailInput {
  purpose: OtpPurpose;
  code: string;
  name: string;
  minutes: number;
}

export interface TripInviteEmailInput {
  inviterName: string;
  tripName: string;
  originLabel: string;
  destinationLabel: string;
  dates: string;
  link: string;
  mode?: TripInviteMode;
}

export type TripInviteMode = 'LINK' | 'ACCOUNT';

const INVITE_COPY: Record<TripInviteMode, { button: string; ignore: string }> = {
  LINK: {
    button: 'Join the trip',
    ignore: 'Did not expect this invite? You can safely ignore this email. You only join the trip if you open the link and choose to.',
  },
  ACCOUNT: {
    button: 'See the invite',
    ignore: 'Did not expect this invite? You can decline it in TripSplit or simply ignore it. You only join the trip if you accept.',
  },
};

const COLOR = {
  ink: '#0f1226',
  inkSoft: '#2a2f4a',
  paper: '#f7f6f2',
  card: '#ffffff',
  line: '#e7e5df',
  muted: '#5b6170',
  faint: '#656a78',
  brand: '#4338ca',
  brandDark: '#3730a3',
  brandSoft: '#eef0ff',
  brandEdge: '#c7cbf7',
  saffron: '#c2410c',
  saffronBright: '#f97316',
  saffronSoft: '#fff1e6',
};

const FONT = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO = "'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace";

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ENTITIES[char] ?? char);
}

function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

interface OtpCopy {
  subject: (code: string) => string;
  heading: string;
  intro: string;
  note: string | null;
  ignore: string;
}

const OTP_COPY: Record<OtpPurpose, OtpCopy> = {
  SIGNUP: {
    subject: (code) => `${code} is your TripSplit verification code`,
    heading: 'Confirm your email',
    intro: 'Welcome to TripSplit. Enter this code to confirm your email and finish creating your account.',
    note: null,
    ignore: 'Did not try to sign up? You can safely ignore this email. No account is created without this code.',
  },
  LOGIN: {
    subject: (code) => `${code} is your TripSplit sign in code`,
    heading: 'Your sign in code',
    intro: 'Enter this code to sign in to TripSplit.',
    note: 'Signing in here signs you out of TripSplit on any other device.',
    ignore: 'Did not try to sign in? You can safely ignore this email. Nobody can get into your account without this code.',
  },
  RESET: {
    subject: () => 'Reset your TripSplit password',
    heading: 'Reset your password',
    intro: 'We got a request to reset the password for your TripSplit account. Enter this code in the app to choose a new one.',
    note: 'Once you set a new password, TripSplit signs you out on every other device to keep your account safe.',
    ignore:
      'Did not ask to reset your password? You can safely ignore this email. Your password stays the same and nobody can change it without this code.',
  },
};

interface LayoutInput {
  title: string;
  preheader: string;
  body: string;
  footer: string;
}

function layout(input: LayoutInput): string {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(input.title)}</title>
<style>
  body { margin: 0; padding: 0; width: 100% !important; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table { border-collapse: collapse; }
  a { color: ${COLOR.brand}; }
  @media only screen and (max-width: 620px) {
    .ts-shell { padding: 20px 10px !important; }
    .ts-card { padding: 28px 20px !important; border-radius: 14px !important; }
    .ts-heading { font-size: 22px !important; line-height: 30px !important; }
    .ts-code { font-size: 30px !important; letter-spacing: 7px !important; padding-left: 7px !important; }
    .ts-button a { display: block !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${COLOR.paper};">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(input.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLOR.paper};">
  <tr>
    <td align="center" class="ts-shell" style="padding:36px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;">
        <tr>
          <td style="padding:0 6px 18px 6px;font-family:${FONT};">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="width:30px;height:30px;background-color:${COLOR.brand};border-radius:9px;text-align:center;vertical-align:middle;font-family:${FONT};font-size:16px;line-height:30px;font-weight:800;color:#ffffff;">T</td>
                <td style="padding-left:10px;font-family:${FONT};font-size:19px;line-height:30px;font-weight:800;color:${COLOR.ink};letter-spacing:-0.2px;">Trip<span style="color:${COLOR.brand};">Split</span></td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td class="ts-card" style="background-color:${COLOR.card};border:1px solid ${COLOR.line};border-radius:18px;padding:40px 40px 36px 40px;font-family:${FONT};color:${COLOR.ink};">
${input.body}
          </td>
        </tr>
        <tr>
          <td style="padding:22px 16px 0 16px;font-family:${FONT};font-size:12px;line-height:19px;color:${COLOR.faint};text-align:center;">
            ${input.footer}
          </td>
        </tr>
        <tr>
          <td style="padding:12px 16px 8px 16px;font-family:${FONT};font-size:12px;line-height:19px;color:${COLOR.faint};text-align:center;">
            TripSplit plans the route and splits the costs fairly for your group.
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function heading(text: string): string {
  return `            <h1 class="ts-heading" style="margin:0 0 14px 0;font-family:${FONT};font-size:26px;line-height:34px;font-weight:800;color:${COLOR.ink};letter-spacing:-0.3px;">${escapeHtml(text)}</h1>`;
}

function paragraph(html: string, margin = '0 0 16px 0'): string {
  return `            <p style="margin:${margin};font-family:${FONT};font-size:16px;line-height:25px;color:${COLOR.inkSoft};">${html}</p>`;
}

function codeBlock(code: string): string {
  return `            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 4px 0;">
              <tr>
                <td align="center" style="background-color:${COLOR.brandSoft};border:1px solid ${COLOR.brandEdge};border-radius:14px;padding:22px 12px 24px 12px;">
                  <div style="font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${COLOR.brand};margin:0 0 10px 0;">Your code</div>
                  <div class="ts-code" style="font-family:${MONO};font-size:38px;line-height:46px;font-weight:700;letter-spacing:12px;padding-left:12px;color:${COLOR.ink};white-space:nowrap;">${escapeHtml(code)}</div>
                </td>
              </tr>
            </table>`;
}

function noteBlock(text: string): string {
  return `            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:20px 0 0 0;">
              <tr>
                <td style="background-color:${COLOR.saffronSoft};border-left:4px solid ${COLOR.saffronBright};border-radius:10px;padding:14px 16px;font-family:${FONT};font-size:14px;line-height:21px;color:${COLOR.saffron};">${escapeHtml(text)}</td>
              </tr>
            </table>`;
}

export function otpEmail(input: OtpEmailInput): EmailContent {
  const copy = OTP_COPY[input.purpose];
  const name = oneLine(input.name) || 'there';
  const minutes = `${input.minutes} minute${input.minutes === 1 ? '' : 's'}`;
  const subject = oneLine(copy.subject(input.code));
  const expiry = `This code expires in ${minutes} and works once. Do not share it with anyone. TripSplit will never ask you for it.`;

  const body = [
    heading(copy.heading),
    paragraph(`Hi ${escapeHtml(name)},`, '0 0 10px 0'),
    paragraph(escapeHtml(copy.intro), '0 0 22px 0'),
    codeBlock(input.code),
    `            <p style="margin:18px 0 0 0;font-family:${FONT};font-size:14px;line-height:22px;color:${COLOR.muted};">This code expires in <strong style="color:${COLOR.ink};">${escapeHtml(minutes)}</strong> and works once. Do not share it with anyone. TripSplit will never ask you for it.</p>`,
    copy.note ? noteBlock(copy.note) : '',
  ]
    .filter((part) => part.length > 0)
    .join('\n');

  const html = layout({
    title: subject,
    preheader: `${copy.heading}. Your code is ${input.code} and it expires in ${minutes}.`,
    body,
    footer: escapeHtml(copy.ignore),
  });

  const text = [
    `Hi ${name},`,
    '',
    copy.intro,
    '',
    `Your code: ${input.code}`,
    '',
    expiry,
    ...(copy.note ? ['', copy.note] : []),
    '',
    copy.ignore,
    '',
    'TripSplit',
  ].join('\n');

  return { subject, html, text };
}

export function tripInviteEmail(input: TripInviteEmailInput): EmailContent {
  const inviter = oneLine(input.inviterName) || 'A friend';
  const tripName = oneLine(input.tripName);
  const route = `${oneLine(input.originLabel)} to ${oneLine(input.destinationLabel)}`;
  const subject = `${inviter} invited you to ${tripName} on TripSplit`;
  const link = escapeHtml(input.link);
  const copy = INVITE_COPY[input.mode ?? 'LINK'];
  const ignore = copy.ignore;

  const body = [
    heading('You are invited on a trip'),
    paragraph(
      `<strong style="color:${COLOR.ink};">${escapeHtml(inviter)}</strong> wants you on <strong style="color:${COLOR.ink};">${escapeHtml(tripName)}</strong>. TripSplit keeps the route, the plans and every shared cost in one place, and works out who owes whom.`,
      '0 0 22px 0',
    ),
    `            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="background-color:${COLOR.paper};border:1px solid ${COLOR.line};border-radius:14px;padding:18px 20px;">
                  <div style="font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${COLOR.saffron};margin:0 0 6px 0;">Trip</div>
                  <div style="font-family:${FONT};font-size:20px;line-height:27px;font-weight:800;color:${COLOR.ink};margin:0 0 6px 0;">${escapeHtml(tripName)}</div>
                  <div style="font-family:${FONT};font-size:15px;line-height:22px;color:${COLOR.inkSoft};">${escapeHtml(route)}</div>
                  <div style="font-family:${FONT};font-size:14px;line-height:21px;color:${COLOR.muted};margin-top:2px;">${escapeHtml(input.dates)}</div>
                </td>
              </tr>
            </table>`,
    `            <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="ts-button" style="margin:28px 0 22px 0;">
              <tr>
                <td align="center" bgcolor="${COLOR.brand}" style="border-radius:12px;background-color:${COLOR.brand};">
                  <a href="${link}" target="_blank" rel="noopener" style="display:inline-block;padding:15px 30px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">${copy.button}</a>
                </td>
              </tr>
            </table>`,
    `            <p style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:${COLOR.muted};">Button not working? Paste this link into your browser:<br><a href="${link}" target="_blank" rel="noopener" style="color:${COLOR.brand};word-break:break-all;">${link}</a></p>`,
  ].join('\n');

  const html = layout({
    title: subject,
    preheader: `${inviter} invited you to ${tripName}, ${route}, ${input.dates}.`,
    body,
    footer: escapeHtml(ignore),
  });

  const text = [
    'Hi there,',
    '',
    `${inviter} invited you to ${tripName} on TripSplit.`,
    '',
    `Trip: ${tripName}`,
    `Route: ${route}`,
    `Dates: ${input.dates}`,
    '',
    `${copy.button}: ${input.link}`,
    '',
    ignore,
    '',
    'TripSplit',
  ].join('\n');

  return { subject, html, text };
}
