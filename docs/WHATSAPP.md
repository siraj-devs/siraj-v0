# Phone verification through WhatsApp

A member proves a phone number is theirs by sending a one-time code from it to
the club's WhatsApp number. Meta tells us which number sent it. Messages that
members send are free. Meta charges for the ones we send, so we send only one
kind: the request to share a hidden number (below). The site shows every other
result.

## Flow

1. On `/profile`, "توثيق عبر واتساب" creates a code (10 minutes, one per
   member) and opens WhatsApp with the message ready to send.
2. Meta posts the message to `/api/whatsapp/webhook`.
3. The sender's number is compared with the profile's:
   - **Same:** saved as `+212…` and marked verified.
   - **Different:** the member confirms or refuses it on their profile. It is
     never saved automatically.
   - **Verified on another account:** refused. To free a number, an editor
     changes the phone of the other member in `/dashboard/members`.
   - **Hidden by WhatsApp** (people who use a username): we reply with
     WhatsApp's "share contact info" button and wait 30 minutes. Contact cards
     sent any other way are ignored, as they could be someone else's.
4. The profile page checks every 3 seconds while it is open and visible.

A member can't edit a verified number away: the new number replaces it only
once it is verified the same way (`phone_verifications.new_phone`). Another
spelling of the same number (`0612…`, `+212 612…`) changes nothing. Editors can
still change any number in `/dashboard/members`, which clears the verification.

Every form saves numbers through `isValidPhone` in `src/lib/phone.ts`: a
Moroccan number, or a foreign one with its country code.

A verified number is required to enroll in a course (`enrollInCourse`) and to
open a class's WhatsApp group, except for students already marked joined. The
rule is `needsPhoneVerification`; it is off while the variables below are
missing. Managers adding someone from the dashboard are not held to it.

Editors of `/dashboard/members` can verify a number by hand, or undo it, from
the member's menu; `members.phone_verified_by` records who did.

## Code

- `src/lib/whatsapp/`: `code` (codes and message), `messages` (parses Meta's
  payload), `verification` (decisions), `webhook` (signature and challenge),
  `store` (database), `client` (asks for a hidden number), `config`
- `src/app/api/whatsapp/webhook/route.ts`, `src/app/actions/phone-verification.ts`
- Table `phone_verifications` (server only; codes are stored hashed)

## Environment

The feature stays hidden until all five are set.

| Variable | Where |
| --- | --- |
| `WHATSAPP_NUMBER` | The club's number with country code. For testing, Meta's test number |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp → API Setup, under the "From" number |
| `WHATSAPP_ACCESS_TOKEN` | API Setup (temporary), or a system user token (below) |
| `WHATSAPP_APP_SECRET` | App settings → Basic |
| `WHATSAPP_VERIFY_TOKEN` | Any random text you choose: `openssl rand -hex 24` |

`WHATSAPP_NUMBER` and `WHATSAPP_PHONE_NUMBER_ID` must be the same phone number.

## Going live

1. Apply the migration (`bun run db:deploy`), set the variables on the host and
   deploy.
2. In the Meta app: Use cases → Customize → Configuration. Callback URL
   `https://<site>/api/whatsapp/webhook`, verify token `WHATSAPP_VERIFY_TOKEN`.
   Then subscribe to the `messages` field.
   Also subscribe the app to the WhatsApp Business Account that owns the number
   (`POST /<WABA_ID>/subscribed_apps` with the access token). The dashboard
   doesn't show this, and without it no message arrives even though everything
   else looks right. `GET` on the same address lists the subscribed apps.
3. App settings → Basic: privacy policy URL `https://<site>/privacy`. Then
   publish the app (Live); in development mode some messages aren't delivered.
4. Replace the temporary token: Business settings → System users → Generate
   token, with `whatsapp_business_messaging` and
   `whatsapp_business_management`. Note its expiry date: after it,
   verification keeps working except for hidden numbers.
5. When the club's number is approved, register it, then update
   `WHATSAPP_NUMBER` and `WHATSAPP_PHONE_NUMBER_ID`. If it is in another
   WhatsApp Business Account, subscribe the app to that one too.

Nobody reads ordinary messages sent to this number: only codes are handled.

## Testing locally

Meta can't reach `localhost`. Either expose the dev server with an HTTPS
tunnel and use its address as the callback URL, or post a signed payload
yourself: `signWebhookBody` in `src/lib/whatsapp/webhook.ts` makes the
`X-Hub-Signature-256` header, and the tests next to it show the payload.
