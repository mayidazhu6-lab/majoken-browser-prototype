import { describe, expect, it } from "vitest";
import { createGame, dispatch } from "../src/domain/reducer";
import { buildResultFeedback } from "../src/ui/resultFeedback";
import type { GameState, Log } from "../src/domain/types";

const game = () =>
  createGame({
    name: "結果魔女",
    seed: "result-feedback",
    magic: "barrier",
    stats: { attack: 4, defense: 3, insight: 3 },
  });
const itemName = (kind: string) => kind;
const log = (state: GameState, patch: Partial<Log>): Log => ({
  seq: (state.logs.at(-1)?.seq ?? 0) + 1,
  day: state.day,
  phase: state.phase,
  type: "test",
  audience: "public",
  text: "何かが起こった",
  ...patch,
});

describe("結果フィードバックカード", () => {
  it("公開行動の結果に、起こったこと・状態変化・次にすることが入る", () => {
    const before = game();
    const after = dispatch(before, { type: "gather", player: 0 });
    const feedback = buildResultFeedback(
      before,
      after,
      { type: "gather", player: 0 },
      itemName,
    );
    expect(feedback?.title).toBe("採集の結果");
    expect(feedback?.happened.length).toBeGreaterThan(0);
    expect(feedback?.changes).toContainEqual({
      label: "残りAP",
      delta: -1,
      tone: "neutral",
    });
    expect(feedback?.next).toBeTruthy();
  });

  it("夜の結果ではFPの増加と呪詛の増加を色分けできる", () => {
    const before = game();
    const after = structuredClone(before);
    after.phase = "results";
    after.players[0].fp += 2;
    after.players[0].curse += 1;
    after.logs.push(log(after, { text: "夜の判定が終わった" }));
    const feedback = buildResultFeedback(
      before,
      after,
      { type: "advance" },
      itemName,
    );
    expect(feedback?.title).toBe("夜の結果");
    expect(feedback?.changes).toContainEqual({
      label: "名声（FP）",
      delta: 2,
      tone: "good",
    });
    expect(feedback?.changes).toContainEqual({
      label: "呪詛",
      delta: 1,
      tone: "bad",
    });
    expect(feedback?.next).toContain("夜の結果を確認");
  });

  it("決闘では自分のHPの増減を表示する", () => {
    const before = game();
    const combat = {
      id: 1,
      participants: [0, 1],
      kind: "public",
      hp: [20, 20],
      done: false,
    } as unknown as GameState["combat"];
    before.combat = combat;
    const after = structuredClone(before);
    after.combat!.hp = [14, 20];
    after.logs.push(log(after, { text: "攻撃を受けた" }));
    const feedback = buildResultFeedback(
      before,
      after,
      { type: "round", player: 0, stance: "attack" },
      itemName,
    );
    expect(feedback?.title).toBe("決闘の結果");
    expect(feedback?.changes).toContainEqual({
      label: "決闘のHP",
      delta: -6,
      tone: "bad",
    });
    expect(feedback?.next).toContain("決闘の行動");
  });

  it("他者だけに見えるログは出さず、変化のない確認ではカードを作らない", () => {
    const before = game();
    const after = structuredClone(before);
    after.logs.push(
      log(after, { audience: [1], text: "秘密の出来事" }),
      log(after, { type: "eventAck", text: "結果を確認" }),
    );
    expect(
      buildResultFeedback(
        before,
        after,
        { type: "eventAck", player: 0 },
        itemName,
      ),
    ).toBeUndefined();
    expect(
      buildResultFeedback(
        before,
        after,
        { type: "vote", player: 0, event: 1 },
        itemName,
      ),
    ).toBeUndefined();
  });
});
