export type DataLayerEntry = Record<string, unknown> | IArguments;

declare global {
  interface Window {
    dataLayer?: DataLayerEntry[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const DEFAULT_GTM_ID = 'GTM-5VZJQS6H';
export const GTM_ORIGIN = 'https://www.googletagmanager.com';
const GTM_ID_PATTERN = /^GTM-[A-Z0-9]{4,12}$/;

export function resolveGtmId(value: string | undefined): string {
  const id = (value ?? '').trim().toUpperCase();
  return GTM_ID_PATTERN.test(id) ? id : DEFAULT_GTM_ID;
}

export const GTM_ID = resolveGtmId(process.env.NEXT_PUBLIC_GTM_ID);
export const GTM_ENABLED = process.env.NODE_ENV === 'production';

export function gtmBootstrap(id: string): string {
  const src = JSON.stringify(`${GTM_ORIGIN}/gtm.js?id=${encodeURIComponent(id)}`);
  return [
    'window.dataLayer=window.dataLayer||[];',
    'window.gtag=window.gtag||function gtag(){window.dataLayer.push(arguments);};',
    "window.gtag('js',new Date());",
    "window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});",
    `var gtmScript=document.createElement('script');gtmScript.async=true;gtmScript.src=${src};`,
    'document.head.appendChild(gtmScript);',
  ].join('');
}

export function gtmNoscriptUrl(id: string): string {
  return `${GTM_ORIGIN}/ns.html?id=${encodeURIComponent(id)}`;
}

export function trackEvent(event: string, params: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event, ...params });
}
