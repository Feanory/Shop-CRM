import type { OrderList } from '@crm/shared';

/** One question of the conversation and what came back for it; lives only in the browser. */
export interface ConversationItem {
  question: string;
  answer: string | null;
  orderList: OrderList | null;
  error: string | null;
  loading: boolean;
}
