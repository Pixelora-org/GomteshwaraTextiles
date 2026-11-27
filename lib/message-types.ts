export const offerStatuses = [
  "pending",
  "accepted",
  "declined",
  "withdrawn",
  "expired",
] as const;

export type OfferStatus = (typeof offerStatuses)[number];

export type ThreadMessage = {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
};

export type ThreadOffer = {
  id: string;
  amountPaise: number;
  status: OfferStatus;
  createdAt: string;
};

export type ThreadPayload = {
  conversationId: string;
  listingId: string;
  listingTitle: string;
  otherName: string;
  otherProfileId: string;
  role: "buyer" | "seller";
  canWrite: boolean;
  messages: ThreadMessage[];
  offers: ThreadOffer[];
};

export type InboxItem = {
  id: string;
  listingTitle: string;
  otherName: string;
  lastMessageAt: string | null;
};
