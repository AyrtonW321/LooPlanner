import { USE_API } from "../lib/catalog/catalog"
import { shouldShowSampleDataBanner } from "../lib/catalog/catalogMode"

/** Non-dismissible warning shown in production builds when live UW catalog proxy is not configured. */
export default function SampleDataBanner() {
  if (!shouldShowSampleDataBanner({ isProd: import.meta.env.PROD, useApi: USE_API })) {
    return null
  }
  return (
    <div
      role="status"
      className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm text-alert-warn"
    >
      Live UW catalog data is not configured for this build — sample course data is shown.
      Do not rely on it for enrollment decisions.
    </div>
  )
}
