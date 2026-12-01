export interface CrewInfo {
  id: string;
  name: string;
  role: string;
  room: string;
  color: string;
  status: "working" | "waiting" | "idle";
  pending: number;
  lastRun: string | null;
  nextRun: string | null;
  lastMessage: string;
}
export interface AttentionItem {
  id: string;
  urgency: "red" | "amber" | "blue";
  title: string;
  detail: string;
  room: string;
}
export interface ShellState {
  today: string;
  top: { revenue: number; spend: number; netProfit: number; ordersToday: number; lowStock: number; pendingApprovals: number; followUpsToday: number };
  attention: AttentionItem[];
  crew: CrewInfo[];
  demoRows: number;
  hasData: boolean;
}
