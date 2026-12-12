import type { Action, GameState, Log } from "../domain/types";
import { visibleToMe } from "./dailyReview";

export type FeedbackTone = "good" | "bad" | "neutral";
export interface FeedbackChange {
  label: string;
  delta: number;
  tone: FeedbackTone;
}
export interface ResultFeedback {
  id: number;
  title: string;
  happened: string[];
  changes: FeedbackChange[];
  next: string;
}

/** Actions whose resolution should be summarised on the feedback card. */
export const RESULT_FEEDBACK_ACTIONS: ReadonlySet<Action["type"]> = new Set([
  "gather",
  "research",
  "forced",
  "reserve",
  "withdraw",
  "shop",
  "brew",
  "magic",
  "usePotion",
  "unlock",
  "reward",
  "tradeReply",
  "challengeReply",
  "surrenderReply",
  "round",
  "elementRound",
  "combatAck",
  "eventAck",
  "publicOutcomeAck",
  "nightReward",
  "advance",
]);

const TITLES: Partial<Record<Action["type"], string>> = {
  gather: "採集の結果",
  research: "研究の結果",
  forced: "行動の結果",
  reserve: "イベントへの予約結果",
  withdraw: "予約取り消しの結果",
  shop: "交換の結果",
  brew: "錬金の結果",
  magic: "固有魔法の結果",
  usePotion: "薬を使った結果",
  unlock: "レシピ解放の結果",
  reward: "報酬の結果",
  tradeReply: "取引の結果",
  challengeReply: "決闘の結果",
  surrenderReply: "決闘の結果",
  round: "決闘の結果",
  elementRound: "決闘の結果",
  combatAck: "決闘の結果",
  eventAck: "イベントの結果",
  publicOutcomeAck: "決闘の結果",
  nightReward: "夜の報酬",
};

const ACK_TYPES = new Set(["combatAck", "eventAck", "publicOutcomeAck"]);

function nextStep(after: GameState): string {
  if (after.result || after.phase === "ended") return "最終結果を確認してね";
  if (after.combat)
    return after.combat.done
      ? "決闘の結果を確認して進んでね"
      : "決闘の行動を選んでね";
  if (after.challenge) return "決闘の申し込みに答えてね";
  if (after.event.resolved && !after.event.acknowledged)
    return "共通イベントの結果を確認してね";
  if (after.players[0].pendingRecipe) return "特殊レシピを選んでね";
  switch (after.phase) {
    case "public": {
      const ownTurn =
        after.publicTurn.order[after.publicTurn.index] === 0 &&
        after.publicTurn.round <= 2;
      if (!ownTurn) return "他の魔女の行動を見守って、進行してね";
      return after.publicTurn.acted
        ? "手番を終えて、次の時間帯へ進んでね"
        : "次の公開行動を選んでね";
    }
    case "magic":
      return "今夜、固有魔法を使うか選んでね";
    case "vote":
      return "次のイベントに投票してね";
    case "night":
      return "夜間行動を選んでね";
    case "duels":
      return "夜の決闘の進行を確認してね";
    case "rewards":
      return "報酬を選んでね";
    case "results":
      return "夜の結果を確認して進んでね";
    case "ho":
      return "課題判定を確認してね";
    case "dawn":
      return "新しい1日を始めてね";
    default:
      return "画面の案内に沿って進んでね";
  }
}

function changes(
  before: GameState,
  after: GameState,
  itemName: (kind: string) => string,
): FeedbackChange[] {
  const me = before.players[0];
  const now = after.players[0];
  const rows: FeedbackChange[] = [];
  const add = (
    label: string,
    delta: number,
    tone: FeedbackTone = delta > 0 ? "good" : "bad",
  ) => {
    if (delta) rows.push({ label, delta, tone });
  };
  add("名声（FP）", now.fp - me.fp);
  // Combat HP, whether the duel is still running or just finished.
  const hpOf = (state: GameState, combatId: number) => {
    const combat =
      state.combat?.id === combatId
        ? state.combat
        : state.combatHistory.find((c) => c.id === combatId);
    if (!combat) return undefined;
    const side = combat.participants.indexOf(0);
    return side >= 0 ? combat.hp[side] : undefined;
  };
  if (before.combat) {
    const hpBefore = hpOf(before, before.combat.id);
    const hpAfter = hpOf(after, before.combat.id);
    if (hpBefore !== undefined && hpAfter !== undefined)
      add("決闘のHP", hpAfter - hpBefore);
  }
  add("攻撃", now.stats.attack - me.stats.attack);
  add("防御", now.stats.defense - me.stats.defense);
  add("洞察", now.stats.insight - me.stats.insight);
  const counts = (items: typeof me.inventory) => {
    const map = new Map<string, number>();
    for (const item of items) map.set(item.kind, (map.get(item.kind) ?? 0) + 1);
    return map;
  };
  const beforeItems = counts(me.inventory);
  const afterItems = counts(now.inventory);
  for (const kind of new Set([...beforeItems.keys(), ...afterItems.keys()]))
    add(
      itemName(kind),
      (afterItems.get(kind) ?? 0) - (beforeItems.get(kind) ?? 0),
    );
  add("レシピ", now.recipes.length - me.recipes.length);
  add("命令権", now.commands.length - me.commands.length);
  add("休息", now.rest - me.rest);
  add("呪詛", now.curse - me.curse, now.curse > me.curse ? "bad" : "good");
  add(
    "行動制限（日）",
    now.availableDay - me.availableDay,
    now.availableDay > me.availableDay ? "bad" : "good",
  );
  add(
    "研究所の損傷",
    after.failed - before.failed,
    after.failed > before.failed ? "bad" : "good",
  );
  add("残りAP", now.ap - me.ap, "neutral");
  return rows;
}

/**
 * Build the result feedback card from the state before/after one resolved
 * action. Presentation only: reads confirmed logs and the player's own
 * state diff, never changes game rules. Returns undefined when nothing
 * visible happened (for example a plain acknowledgement).
 */
export function buildResultFeedback(
  before: GameState,
  after: GameState,
  action: Action,
  itemName: (kind: string) => string,
  formatLog: (log: Log) => string = (log) => log.text,
): ResultFeedback | undefined {
  if (!RESULT_FEEDBACK_ACTIONS.has(action.type)) return undefined;
  const happened = [
    ...new Set(
      after.logs
        .slice(before.logs.length)
        .filter((log) => visibleToMe(log) && !ACK_TYPES.has(log.type))
        .map((log) => formatLog(log).trim())
        .filter(Boolean),
    ),
  ].slice(0, 5);
  const rows = changes(before, after, itemName);
  if (!happened.length && !rows.length) return undefined;
  const title =
    TITLES[action.type] ??
    (after.phase === "results" || after.phase === "ho" || after.phase === "dawn"
      ? "夜の結果"
      : after.event.resolved && !before.event.resolved
        ? "イベントの結果"
        : "進行の結果");
  return {
    id: after.logs.at(-1)?.seq ?? after.revision,
    title,
    happened: happened.length ? happened : ["結果が確定しました。"],
    changes: rows.length
      ? rows
      : [{ label: "状態の変化なし", delta: 0, tone: "neutral" }],
    next: nextStep(after),
  };
}
