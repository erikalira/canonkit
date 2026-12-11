// @ts-check
/** Recommended per-harness choices. These names stay in each vendor's catalog. */

/** @typedef {import("./model-config.js").ModelChoices} ModelChoices */
/** @typedef {import("./model-config.js").ChoiceEntry} ChoiceEntry */
/** @typedef {{ id: string, efforts?: string[] }} DiscoveredModel */
/** @typedef {{ harnesses?: Record<string, { status?: string, reason?: string, models?: DiscoveredModel[] }> }} ModelCatalog */
/** @typedef {{ harness: string, choices: Record<string, ChoiceEntry>, unset: { level: string, field?: string, reason: string }[] }} Recommendation */

const NEEDS = ["deep", "standard", "light"];
/** @type {Record<string, Record<string, { model?: string, tier?: string, effort: string }>>} */
const PRESETS = {
  claude: {
    deep: { model: "opus", effort: "medium" },
    standard: { model: "sonnet", effort: "medium" },
    light: { model: "haiku", effort: "low" },
  },
  codex: {
    deep: { tier: "sol", effort: "medium" },
    standard: { tier: "luna", effort: "medium" },
    light: { tier: "terra", effort: "low" },
  },
};

/**
 * @param {string} a
 * @param {string} b
 */
function compareVersions(a, b) {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const delta = (left[i] ?? 0) - (right[i] ?? 0);
    if (delta) return delta;
  }
  return 0;
}

/** @param {DiscoveredModel[] | null | undefined} models */
function codexTiers(models) {
  /** @type {Record<string, (DiscoveredModel & { version: string })[]>} */
  const found = { sol: [], luna: [], terra: [] };
  for (const model of models ?? []) {
    const match = /^gpt-(\d+(?:\.\d+)*?)-(sol|luna|terra)$/.exec(model?.id ?? "");
    if (!match) continue;
    found[match[2]].push({ ...model, version: match[1] });
  }
  /** @type {Record<string, DiscoveredModel & { version: string }>} */
  const out = {};
  for (const [tier, items] of Object.entries(found)) {
    items.sort((a, b) => compareVersions(b.version, a.version) || a.id.localeCompare(b.id));
    if (items.length) out[tier] = items[0];
  }
  return out;
}

/**
 * @param {ModelCatalog | null | undefined} catalog
 * @param {string} harness
 * @returns {Recommendation}
 */
function resolveRecommended(catalog, harness) {
  if (!Object.hasOwn(PRESETS, harness)) throw new Error(`no recommended model preset for ${harness}`);
  const record = catalog?.harnesses?.[harness];
  const models = record?.status === "discovered" && Array.isArray(record.models) ? record.models : [];
  const byId = new Map(models.map((model) => [model.id, model]));
  const tiers = harness === "codex" ? codexTiers(models) : null;
  /** @type {Recommendation["choices"]} */
  const choices = {};
  /** @type {Recommendation["unset"]} */
  const unset = [];

  for (const need of NEEDS) {
    const preset = PRESETS[harness][need];
    // A codex preset names a tier, every other preset a model; `tiers` exists only for codex.
    const model =
      harness === "codex"
        ? /** @type {ReturnType<typeof codexTiers>} */ (tiers)[/** @type {string} */ (preset.tier)]
        : byId.get(/** @type {string} */ (preset.model));
    if (!model) {
      const reason =
        record?.status === "discovered"
          ? harness === "codex"
            ? `no discovered model matches tier ${preset.tier}`
            : `recommended model ${preset.model} was not discovered`
          : `model discovery is ${record?.status ?? "unknown"}${record?.reason ? `: ${record.reason}` : ""}`;
      unset.push({ level: need, reason });
      continue;
    }
    /** @type {ChoiceEntry} */
    const entry = { model: model.id };
    if (model.efforts?.includes(preset.effort)) entry.effort = preset.effort;
    else unset.push({ level: need, field: "effort", reason: `recommended effort ${preset.effort} was not reported for ${model.id}` });
    choices[need] = entry;
  }

  return { harness, choices, unset };
}

/**
 * Apply resolved levels while retaining unresolved choices and agent overrides.
 *
 * @param {ModelChoices} document
 * @param {Pick<Recommendation, "harness"> & { choices?: Recommendation["choices"] }} recommendation
 */
function applyRecommendedChoices(document, recommendation) {
  const { harness, choices } = recommendation;
  const data = document;
  data.harnesses ??= {};
  const current = data.harnesses[harness] ?? {};
  const next = { ...current };
  const levels = { ...(current.levels ?? {}), ...structuredClone(choices ?? {}) };
  if (Object.keys(levels).length) next.levels = levels;
  else delete next.levels;
  if (Object.keys(next).length) data.harnesses[harness] = next;
  else delete data.harnesses[harness];
  return data;
}

/**
 * @param {ModelChoices} document
 * @param {ModelCatalog | null | undefined} catalog
 * @param {string} harness
 */
function applyRecommendedForHarness(document, catalog, harness) {
  return applyRecommendedChoices(document, resolveRecommended(catalog, harness));
}

export { NEEDS, PRESETS, compareVersions, codexTiers, resolveRecommended, applyRecommendedChoices, applyRecommendedForHarness };
