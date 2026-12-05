import Script from "next/script";

/** GA4 with gtag.js. Page views of client navigations come from GA4's enhanced measurement (history changes), so
 *  nothing here sends them. `id` was checked by gaMeasurementId (a G- id), and goes in as a JSON string anyway. */
export function GoogleAnalytics({ id }: { id: string }) {
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} />
      <Script id="ga4">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(id)});`}
      </Script>
    </>
  );
}
