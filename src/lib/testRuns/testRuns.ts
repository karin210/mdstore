/**
 * The test runs of a prompt revision (table prompt_test_runs) and the figures the listing shows from them.
 * The staff measure each run locally (mdstore-tests, see docs/testing-procedure.md) and publish it with the
 * `publish-prompt-test` script; runs left out by the staff (`included: false`) don't count.
 */

export interface TestRun {
  id: string;
  revision_id: string;
  /** The test's ID in mdstore-tests, e.g. v3.0_c_nextjs_opencode_big-pickle_r01. */
  test_id: string;
  scenario: string;
  framework: string;
  agent: string;
  agent_version: string | null;
  /** The exact model ID the agent used, e.g. claude-sonnet-5-5 or opencode/big-pickle. */
  model_id: string;
  model_name: string | null;
  /** The reasoning effort setting; null when the model has none. */
  effort: string | null;
  /** YYYY-MM-DD. */
  run_date: string;
  /** Tokens the prompt added to the context: context at the end of the run minus context before it. */
  net_context_growth: number;
  total_tokens: number;
  duration_minutes: number;
  included: boolean;
}

/** The columns every query of test runs reads, matching TestRun. */
export const TEST_RUN_COLUMNS =
  "id, revision_id, test_id, scenario, framework, agent, agent_version, model_id, model_name, effort, run_date, net_context_growth, total_tokens, duration_minutes, included";

/** One agent, model and effort combination the prompt was tested with. */
export interface TestSetup {
  agent: string;
  /** The agent versions used, oldest first as they sort as text. */
  agent_versions: string[];
  model_id: string;
  model_name: string | null;
  effort: string | null;
  run_count: number;
}

export interface TestSummary {
  run_count: number;
  /** Averages over the included runs, rounded to whole tokens. */
  average_net_context_growth: number;
  average_total_tokens: number;
  /** Run time in whole minutes. */
  duration: { min: number; average: number; max: number };
  setups: TestSetup[];
}

function average(values: number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/** The figures of a revision's included runs; null when none counts (the listing then says it isn't tested yet). */
export function summarize_test_runs(runs: readonly TestRun[]): TestSummary | null {
  const counted = runs.filter((run) => run.included);
  if (counted.length === 0) return null;

  const durations = counted.map((run) => run.duration_minutes);
  const setups = new Map<string, TestSetup>();
  for (const run of counted) {
    const key = [run.agent, run.model_id, run.effort ?? ""].join("\u0000");
    const setup = setups.get(key) ?? {
      agent: run.agent,
      agent_versions: [],
      model_id: run.model_id,
      model_name: run.model_name,
      effort: run.effort,
      run_count: 0,
    };
    setup.run_count += 1;
    if (run.agent_version && !setup.agent_versions.includes(run.agent_version)) {
      setup.agent_versions = [...setup.agent_versions, run.agent_version].toSorted();
    }
    setups.set(key, setup);
  }

  return {
    run_count: counted.length,
    average_net_context_growth: average(counted.map((run) => run.net_context_growth)),
    average_total_tokens: average(counted.map((run) => run.total_tokens)),
    duration: { min: Math.min(...durations), average: average(durations), max: Math.max(...durations) },
    setups: [...setups.values()],
  };
}
