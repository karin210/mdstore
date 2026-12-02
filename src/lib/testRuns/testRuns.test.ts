import { describe, expect, it } from "vitest";
import { summarize_test_runs, type TestRun } from "@/lib/testRuns/testRuns";

function run(overrides: Partial<TestRun> = {}): TestRun {
  return {
    id: "run-1",
    revision_id: "revision-1",
    test_id: "v3.0_c_nextjs_opencode_big-pickle_r01",
    scenario: "C: built project with an existing design",
    framework: "nextjs",
    agent: "opencode",
    agent_version: "2.3.0",
    model_id: "opencode/big-pickle",
    model_name: "Big Pickle",
    effort: null,
    run_date: "2026-12-01",
    net_context_growth: 65385,
    total_tokens: 1933637,
    duration_minutes: 41,
    included: true,
    ...overrides,
  };
}

describe("summarize_test_runs", () => {
  it("returns null when no run counts", () => {
    expect(summarize_test_runs([])).toBeNull();
    expect(summarize_test_runs([run({ included: false })])).toBeNull();
  });

  it("gives one run's own figures", () => {
    expect(summarize_test_runs([run()])).toEqual({
      run_count: 1,
      average_net_context_growth: 65385,
      average_total_tokens: 1933637,
      duration: { min: 41, average: 41, max: 41 },
      setups: [
        {
          agent: "opencode",
          agent_versions: ["2.3.0"],
          model_id: "opencode/big-pickle",
          model_name: "Big Pickle",
          effort: null,
          run_count: 1,
        },
      ],
    });
  });

  it("averages the included runs and groups them by agent, model and effort", () => {
    const summary = summarize_test_runs([
      run(),
      run({
        id: "run-2",
        agent: "claude-code",
        agent_version: "2.1.333",
        model_id: "claude-sonnet-5-5",
        model_name: "Sonnet 5.5",
        effort: "high",
        net_context_growth: 212222,
        total_tokens: 14262106,
        duration_minutes: 17,
      }),
      run({ id: "run-3", agent_version: "2.2.0", net_context_growth: 1, total_tokens: 1, duration_minutes: 60 }),
      run({ id: "run-4", duration_minutes: 999, included: false }),
    ]);

    expect(summary?.run_count).toBe(3);
    expect(summary?.average_net_context_growth).toBe(Math.round((65385 + 212222 + 1) / 3));
    expect(summary?.average_total_tokens).toBe(Math.round((1933637 + 14262106 + 1) / 3));
    expect(summary?.duration).toEqual({ min: 17, average: 39, max: 60 });
    expect(summary?.setups.map((setup) => [setup.agent, setup.effort, setup.run_count, setup.agent_versions])).toEqual([
      ["opencode", null, 2, ["2.2.0", "2.3.0"]],
      ["claude-code", "high", 1, ["2.1.333"]],
    ]);
  });
});
