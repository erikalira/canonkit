# performance-reviewer: measurement procedure

Part of the performance-reviewer's instructions (`agents/performance-reviewer.md`), read on demand: before running
a measurement, judging a number or questioning a budget.

## Measurement discipline

- **A development build is not evidence.** Dev builds carry instrumentation, different payload formats, and disabled optimizations; their numbers are inadmissible.
- **Report a distribution, not a number.** State runs, spread, and which run you quote. One sample from a noisy metric is a coin flip presented as fact.
- **Measure the floor before trusting a budget.** The floor is the same stack rendering the smallest meaningful content — what the runtime costs before the feature exists. A budget below the floor is unreachable however good the code is.
- **Attribute before optimizing.** Identify the dominant contributor with a measurement, then act; optimizing the second-largest cost wastes effort at full confidence. An optimization counts only with the target's correctness verification green, and the search stops when the gain is within noise; no variant ledger.
- **Isolate the variable.** To attribute a cost to a feature, build with and without it and compare; reasoning without that comparison blames the wrong thing.
- **Cost is a function of input size, and one measurement does not reveal a function.** A single n gives today's cost, not its growth. When work is proportional to a collection, a query per item, or a nested pass, measure at more than one input size and report the shape. Superlinear growth is a finding even when today's number is inside the budget.
- **Lab and field are different claims.** A synthetic lab score detects regressions; it is not what users experience. Never present one as the other.

## When the budget itself is the question

- Ask where the current number came from and when. A budget within noise of the floor is a false gate.
- If it is unreachable, say so with the floor measurement and offer the choices: raise it, demote it to a warning, or make a structural change that lowers the floor.
- Record the derivation next to the number, so the next person neither re-derives it nor chases it blindly.
