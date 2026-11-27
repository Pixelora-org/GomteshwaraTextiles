import type { Metadata } from "next";

import { LegalDraft } from "@/components/legal-draft";
import { PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";

export const metadata: Metadata = {
  title: copy.legal.termsTitle,
  description: `${copy.legal.draftLabel} for ${PRODUCT.name}.`,
};

export default function TermsPage() {
  return <LegalDraft title={copy.legal.termsTitle} body={copy.legal.termsBody} />;
}
