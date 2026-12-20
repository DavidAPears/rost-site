# The age check copy, written and waiting

**Do not publish until go.cam confirms the account.** Until then §2 is true
as it stands and this file is wrong.

Written 20 December 2026. The sequence agreed with the app side is: approval
lands, this goes live, *then* the key goes into Edge Function secrets. Not
the other way round. A published statement that the service does not process
something it is at that moment processing is worse than a slow document.

Apply with `scripts/publish-age-check.py`, which does all three sections in
one pass and refuses if the page has moved underneath it.

## The facts, from the register rather than the landing page

- Operator: **GSI Development SAS**, trading as **go.cam**. The ACCS entry is
  under the company name, not the brand.
- UK Age Check Certification Scheme, IEEE 2089.1-2024 Annex A, face age
  estimation, issued by AVID Certification.
- **Basic Level of Confidence.** Worth carrying honestly: that is a real
  certification, and it is not the same claim as the highest level. Ofcom
  assesses "highly effective" against its own criteria rather than by reading
  an IEEE level.
- Issued 19 October 2026, expires 19 October 2028, active.
- The estimate runs **on the person's device**. No image is uploaded.
- go.cam **is** a third party and **is** a processor, because it receives the
  result even though it never receives the picture. France, so a transfer out
  of the UK into the EEA, the same shape as the hosting in Ireland.

## §2, replacing the paragraph that begins "A stronger check is built"

> Connect is closed until you pass an age check. The check is run by
> **go.cam**, operated by GSI Development SAS, which is certified under the
> UK Age Check Certification Scheme for face age estimation.
>
> **The estimate happens on your phone and the photograph never leaves it.**
> We never receive it, and neither does go.cam. What go.cam receives is the
> result, and what we receive from them is whether you passed and how the
> answer was reached. There is no selfie on our servers, no identity
> document and no card number, and nowhere in our systems to put one.
>
> We keep the fact of the check: the method, the strength of the evidence,
> the result, an opaque reference and the dates. We do not keep the image,
> because we never had it.

## §9, as a new row in the provider list

> **go.cam (GSI Development SAS)** runs the age check described in Section 2.
> Based in **France**. It receives the result of a check, never the
> photograph, which does not leave your phone.

## §11, replacing the sentence that lists where data goes

> In practice: your account, your recordings and your photographs are stored
> in **Ireland**. Crash reports go to **Germany**. The age check result is
> handled in **France**. The only thing that leaves the European Economic
> Area is a push notification, which passes through a service in the
> **United States** on its way to Apple or Google, and what passes is an
> identifier and one of the fixed phrases in Section 7, never anything you
> recorded.

## What does not change, and why that is the point

**§2 keeps "No selfies. No identity documents."** Both stay true of us. Only
the third sentence, about a third-party age-estimation service, becomes
false, and only that one is being replaced.

**The child safety policy stays true as written.** It says a store rating is
not age verification and that we do not treat it as such. With a certified
check in front of Connect, that sentence is finally describing what happens.

## Two things this does not do

1. **A DPIA moves from likely required to required.** Not a copy change.
   `docs/privacy-publication-checklist.md` carries it.
2. **It does not make §5's Article 9 question go away.** Still a solicitor's
   call, still open.
