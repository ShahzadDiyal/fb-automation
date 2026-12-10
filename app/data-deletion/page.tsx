import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactBlock, LegalList, LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Data Deletion — FB Page Poster",
  description:
    "How to delete your data from FB Page Poster by Royal Furnitures and remove the app's Facebook access.",
};

export default function DataDeletionPage() {
  return (
    <LegalPage
      title="Data Deletion Instructions"
      intro="FB Page Poster, operated by Royal Furnitures, stores only the data needed to publish posts to Facebook Pages you manage: your connected Facebook account details, the list of your Pages, encrypted Page access tokens, and the posts, queue and history you create in the app. You can delete this data at any time using the steps below."
    >
      <LegalSection heading="Option 1: Disconnect inside the app (immediate)">
        <LegalList
          items={[
            <>
              Open <strong>FB Page Poster</strong> and go to{" "}
              <strong>Facebook Accounts</strong>.
            </>,
            <>
              Click <strong>Disconnect</strong> next to the Facebook account you want to
              remove.
            </>,
            <>
              The stored access tokens for that account are deleted immediately, and the app
              can no longer publish to its Pages.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection heading="Option 2: Remove the app from Facebook">
        <LegalList
          items={[
            <>
              Log in to Facebook and open{" "}
              <strong>Settings &amp; privacy → Settings → Apps and websites</strong>.
            </>,
            <>
              Find <strong>FB Page Poster</strong> in the list of active apps and click{" "}
              <strong>Remove</strong>.
            </>,
            <>
              This revokes the app&apos;s access to your account and Pages straight away. The
              app will no longer be able to publish posts for you.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection heading="Option 3: Request full deletion from us">
        <p>
          To have all data associated with your Facebook account deleted from our server —
          including connected-account details, Page list, stored tokens, queued posts and
          publishing history — contact us and tell us the name of the Facebook account and the
          Pages involved:
        </p>
        <ContactBlock />
        <p>
          We will delete the data and confirm to you once it is done, normally within 30 days
          of your request. Posts already published on Facebook are not deleted by this
          request; you can delete those directly from your Page at any time.
        </p>
      </LegalSection>

      <LegalSection heading="What is deleted">
        <LegalList
          items={[
            <>Your connected Facebook account record and its encrypted access tokens.</>,
            <>The stored list of your Facebook Pages.</>,
            <>Queued, scheduled and draft posts created for your Pages.</>,
            <>Publishing history and logs relating to your Pages.</>,
          ]}
        />
        <p>
          For more detail on what data the app holds and why, see our{" "}
          <Link href="/privacy-policy" className="font-medium text-brand-dark hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection heading="Contact">
        <ContactBlock />
      </LegalSection>
    </LegalPage>
  );
}
