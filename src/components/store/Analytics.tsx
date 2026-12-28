/**
 * TALLA — Marketing pixels & analytics.
 * IDs come from store settings (admin-editable) or env fallbacks.
 * Nothing loads when IDs are unset.
 */
export function Analytics({
  locale,
  metaPixelId,
  gaId,
}: {
  locale: string;
  metaPixelId: string | null;
  gaId: string | null;
}) {
  const pixel = metaPixelId || process.env.NEXT_PUBLIC_META_PIXEL_ID || null;
  const ga = gaId || process.env.NEXT_PUBLIC_GA_ID || null;

  return (
    <>
      {pixel && (
        <script
          id="talla-meta-pixel"
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`,
          }}
        />
      )}
      {ga && (
        <>
          <script async src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} />
          <script
            id="talla-ga"
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}');`,
            }}
          />
        </>
      )}
      <span className="hidden">{locale}</span>
    </>
  );
}
