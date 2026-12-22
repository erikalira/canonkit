// @ts-check
/**
 * The agents' names before 4.0 and the role names that replaced them. This is
 * the one table: cleanup, `add`/`remove`, model-choice lookup, doctor and the
 * older-copy report read it. hooks/ and the dashboard are distributed
 * standalone and keep their own copy, which a test checks against this one.
 */

/** @type {Readonly<Record<string, string>>} old name -> role name */
const RENAMES = Object.freeze({
  scott: "product-owner",
  archie: "architect",
  bob: "software-engineer",
  quinn: "qa-reviewer",
  gard: "security-reviewer",
  pixie: "ux-reviewer",
  perry: "performance-reviewer",
  pipe: "devops",
  spencer: "tech-writer",
  virgo: "harness-maintainer",
  dana: "data-analyst",
  maya: "game-designer",
  nova: "visual-designer",
  echo: "audio-designer",
  iris: "ml-engineer",
});

const FORMER = new Map(Object.entries(RENAMES).map(([old, role]) => [role, old]));

/** The name `role` had before 4.0, or undefined. @param {string} role */
const formerName = (role) => FORMER.get(role);

/** The role name for `name`, which may be an old or a current one. @param {string} name */
const roleName = (name) => (Object.hasOwn(RENAMES, name) ? RENAMES[name] : name);

export { RENAMES, formerName, roleName };
