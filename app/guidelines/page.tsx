import type { Metadata } from "next";

import { LegalDraft } from "@/components/legal-draft";
import { PRODUCT } from "@/lib/config";
import { copy } from "@/lib/copy";

export const metadata: Metadata = {
  title: copy.legal.guidelinesTitle,
  description: `${copy.legal.draftLabel} for ${PRODUCT.name}.`,
};

export default function GuidelinesPage() {
  return (
    <LegalDraft
      title={copy.legal.guidelinesTitle}
      body={copy.legal.guidelinesBody}
    />
  );
}
