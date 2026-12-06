# HotelOS bank-credit matching setup

## What is implemented

- Owner-managed merchant UPI ID at `/admin/payment-settings`.
- One-time property webhook key generation at the same page. Only the hash is stored by the database; the raw key is shown once.
- `POST /api/payments/bank-credit` forwards the bank alert to the `hotelos-bank-credit` Supabase Edge Function.
- The Edge Function validates the property key, parses a credited amount and labelled UTR/RRN, stores only a SHA-256 hash of the raw SMS, and calls the matching function.
- A matching UTR + exact amount can mark a pending payment paid only when there is exactly one eligible submission and the bank credit timestamp is from 5 minutes before through 45 minutes after payment creation.
- If the UTR is entered after the bank SMS, the payment-submission trigger retries matching. Unmatched or ambiguous records stay unpaid for manual finance review.

## Owner setup

1. Sign in with the property's owner account.
2. Open **Payments & folios → Bank alert setup**, or visit `/admin/payment-settings`.
3. Enter the hotel's authorised merchant UPI ID and save it. Do not use a personal account for routine hotel collections.
4. Generate a one-time webhook key when ready to configure the trusted forwarding device.
5. Copy and store the key securely. It cannot be shown again; rotating it invalidates the previous key.

## Forwarder request contract

The trusted device sends the complete bank-credit SMS to:

```text
POST https://<your-hotelos-domain>/api/payments/bank-credit
Content-Type: application/json
x-hotelos-key: <one-time property webhook key>
```

JSON body:

```json
{
  "propertyId": "<the property's UUID>",
  "sms": "<the bank's original credited transaction SMS>"
}
```

Do not put the webhook key in the JSON body, a URL, or a guest-facing page. The forwarder must send only genuine incoming bank-credit alerts; do not forward debit, balance, OTP, or unrelated messages.

## Important limitations

- This is **SMS-assisted matching**, not a direct bank API or bank-statement confirmation. A forwarded message can be forged or altered if the phone or forwarding software is compromised.
- The parser intentionally requires a credited/received/deposited phrase, a currency amount, and a labelled UTR/UPI reference/RRN. Unsupported SMS formats are ignored rather than guessed.
- Duplicate UTRs, multiple matching submissions, amount mismatches, out-of-window credits, and unmatched alerts do not mark a payment paid.
- Manual finance verification remains available. Staff must reconcile collections against the bank statement.
- No real-money test has been performed. Any live payment test must be arranged by the authorised adult hotel account holder using the hotel's approved merchant account; do not use a personal payment account for test collections.
- The Edge Function uses Supabase's server-side function secrets. The Vercel app does not need a service-role key for this endpoint.
- The existing production deployment is not updated until the branch passes verification and is deployed. Do not accept live payments through the new flow until the updated production build is available and the owner has saved the merchant UPI ID.
