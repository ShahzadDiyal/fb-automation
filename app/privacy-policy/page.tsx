import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { ContactBlock, LegalList, LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy — FB Page Poster",
  description:
    "How FB Page Poster by Royal Furnitures accesses, uses, stores and deletes Facebook data.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="FB Page Poster is a tool operated by Royal Furnitures that lets a Facebook user connect their own Facebook account and publish posts to Facebook Pages they manage, through the official Meta Graph API. This policy explains what data the app accesses, why, how it is stored, and how it can be deleted."
    >
      <LegalSection heading="What data we access">
        <p>
          When you connect a Facebook account using Facebook Login, the app accesses only the
          data needed to publish posts to your Pages:
        </p>
        <LegalList
          items={[
            <>
              <strong>Your Facebook account identifier and name</strong>, so the connected
              account can be shown and managed inside the app.
            </>,
            <>
              <strong>The list of Facebook Pages you manage</strong> (Page names and Page IDs),
              including Pages held in a business portfolio, so you can choose which Pages to
              post to.
            </>,
            <>
              <strong>Page access tokens</strong> issued by Meta for those Pages, which the app
              uses to publish posts and comments on your behalf.
            </>,
            <>
              <strong>The posts you create in the app</strong> — captions, images, locations,
              comments and scheduling details — together with the resulting Facebook post IDs
              and publishing status, so your queue and history can be shown to you.
            </>,
          ]}
        />
        <p>
          The app does not access your Facebook password, your private messages, your friends
          list, or data about people who interact with your Pages.
        </p>
      </LegalSection>

      <LegalSection heading="Why we access it (purpose)">
        <p>
          The data is used for one purpose only: publishing the posts you create to the
          Facebook Pages you select, at the times you choose. The Facebook permissions the app
          requests are used as follows:
        </p>
        <LegalList
          items={[
            <>
              <strong>pages_show_list</strong> — to list the Pages you manage so you can select
              them.
            </>,
            <>
              <strong>pages_read_engagement</strong> — to read back basic details of posts the
              app published (for example to confirm a location tag was attached).
            </>,
            <>
              <strong>pages_manage_posts</strong> — to publish, schedule and manage posts on
              your Pages.
            </>,
            <>
              <strong>pages_manage_engagement</strong> — to add the comments you configure to
              your own published posts.
            </>,
            <>
              <strong>pages_messaging</strong> — to support message call-to-action options on
              posts where Facebook allows them.
            </>,
            <>
              <strong>business_management</strong> — to find Pages you manage through a
              business portfolio so they can be selected for posting.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection heading="How data is stored and protected">
        <LegalList
          items={[
            <>
              Facebook access tokens and app secrets are stored{" "}
              <strong>encrypted (AES-256-GCM)</strong> on the server running the app. They are
              never shown in the app interface and never sent anywhere except to Meta&apos;s
              official Graph API when publishing.
            </>,
            <>
              Your post content, queue and history are stored on that same server so scheduled
              posts can be published and past posts can be reviewed.
            </>,
            <>
              We do not use your Facebook data for advertising, profiling, or analytics, and we
              do not build profiles of you or your Page audiences.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection heading="Sharing and selling of data">
        <p>
          We do not sell your data. We do not share your Facebook data with third parties. Data
          is sent only to Meta (Facebook) through the official Graph API in order to publish
          the posts and comments you create, and it is governed by Meta&apos;s own terms and
          privacy policy once published on Facebook.
        </p>
      </LegalSection>

      <LegalSection heading="How long data is kept">
        <p>
          Connected-account data and Page access tokens are kept only while the account stays
          connected in the app. Post content, queue entries and history are kept so you can
          review what was published. You can remove this data at any time using the steps on
          our{" "}
          <Link href="/data-deletion" className="font-medium text-brand-dark hover:underline">
            Data Deletion
          </Link>{" "}
          page.
        </p>
      </LegalSection>

      <LegalSection heading="Your control">
        <LegalList
          items={[
            <>
              You can disconnect a Facebook account inside the app at any time, which deletes
              its stored access tokens.
            </>,
            <>
              You can remove the app&apos;s access from your Facebook settings at any time,
              which immediately stops the app from publishing to your Pages.
            </>,
            <>
              You can request deletion of all data associated with your account — see the{" "}
              <Link
                href="/data-deletion"
                className="font-medium text-brand-dark hover:underline"
              >
                Data Deletion
              </Link>{" "}
              page.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection heading="Changes to this policy">
        <p>
          If this policy changes, the updated version will be published on this page with a new
          &ldquo;Last updated&rdquo; date.
        </p>
      </LegalSection>

      <LegalSection heading="Contact">
        <p>Questions about this policy or your data:</p>
        <ContactBlock />
      </LegalSection>
    </LegalPage>
  );
}
