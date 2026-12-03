# DUCK Gym Performance
Mobile-first static web app for the existing six-tab Google Sheets gym workbook. No paid services, keys, or private workout records in this repository.

## Setup
Enable Google Sheets API in a Google Cloud project. Create a Web application OAuth client in Google Auth Platform. Add https://hackingnuts-dev.github.io as an authorized JavaScript origin (no path). If the app is in testing, add both existing workbook editors as test users. Enter the client ID and workbook link into the web app on each device. Sign in with Google and grant Sheets access. The app requests the Sheets read/write scope, not Gmail or Drive access; it operates on the configured workbook. Google Sheets sharing remains the authorization boundary. Coach and athlete modes are interface choices, not separate enforced roles.

Tokens stay in memory; configuration stays on device. The service worker caches only same-origin static assets, not private workbook data. Reconnect when the token expires. No offline writes. Refresh after external edits; visible pages refresh every minute unless editing. Save checks the source row for changes before writing, but simultaneous writes can still race.

Recovery edits should be prospective; historical edits can shift recorded dates due to workbook formulas. The workbook currently supports 200 workout rows and 30 recovery records. Strength estimates are not measured maxes; Hip Flexor uses plates. Use coach/medical guidance for injury recovery.

GitHub Pages hosting is free for this public repo under normal usage limits. OAuth setup and real account end-to-end testing are required before use.
