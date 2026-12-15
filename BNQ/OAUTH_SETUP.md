# OAuth login setup

The Google, GitHub, and Microsoft buttons use OAuth authorization-code flow with PKCE. OAuth works only when BNQ is served over HTTP(S); opening `static/index.html` directly does not support provider sign-in.

## Provider callback URLs

Set `BNQ_PUBLIC_BASE_URL` to the exact origin used to open BNQ, without a trailing path. Register these callback URLs in each provider's application settings:

- Google: `${BNQ_PUBLIC_BASE_URL}/auth/google/callback`
- GitHub: `${BNQ_PUBLIC_BASE_URL}/auth/github/callback`
- Microsoft: `${BNQ_PUBLIC_BASE_URL}/auth/microsoft/callback`

For local development, the default server origin is `http://127.0.0.1:8080`. Use HTTPS for any deployed site.

## Server environment

Set these variables in the server process environment, then restart the server:

- `BNQ_PUBLIC_BASE_URL`
- `BNQ_GOOGLE_CLIENT_ID` and `BNQ_GOOGLE_CLIENT_SECRET`
- `BNQ_GITHUB_CLIENT_ID` and `BNQ_GITHUB_CLIENT_SECRET`
- `BNQ_MICROSOFT_CLIENT_ID` and `BNQ_MICROSOFT_CLIENT_SECRET`

Keep client secrets on the server. Do not put them in browser JavaScript or commit them to the repository. A provider without credentials configured will return an explicit setup error rather than create a demo account.
