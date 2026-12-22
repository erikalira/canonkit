# agent-naming Specification

## Purpose

Defines the role-based identifiers the CanonKit team is installed and dispatched
under, and how installations that used earlier names move to them.

## Requirements

### Requirement: Agents are identified by role

Every agent CanonKit ships SHALL be installed and dispatched under a name that
states its role. Installed instructions, agent definitions, skills and gate
messages MUST refer to agents by that name.

#### Scenario: Fresh install
- **WHEN** CanonKit is installed where no earlier version was
- **THEN** every installed agent file and instruction block uses role names and none presents a persona as an agent to dispatch

#### Scenario: Persona in the dashboard
- **WHEN** the dashboard shows activity of a role that had a persona
- **THEN** it may show the persona as a label next to the role

### Requirement: Upgrade retires owned old-named files

Upgrading SHALL read the install records of earlier versions and remove an
old-named file only when the record shows CanonKit wrote it and its content is
unchanged. Any other old-named file MUST be kept and named with its new
counterpart. New files MUST be written before old ones are removed. A dry run
MUST write and delete nothing. Project specialists have no install record and
follow "Old specialist names are accepted by add and remove".

#### Scenario: Unchanged installed file
- **WHEN** an upgrade finds an old-named agent file it installed, unmodified
- **THEN** it installs the new-named agent and removes the old file

#### Scenario: Edited or unrecorded file
- **WHEN** an old-named agent file was edited, no install record covers it, or the record only observed it
- **THEN** it is kept, and install and doctor say it is a duplicate of the new-named agent and can be deleted by hand

#### Scenario: Dry run
- **WHEN** the upgrade runs with dry run
- **THEN** each file it would add, remove or keep is listed and the disk is unchanged

### Requirement: A file CanonKit does not own is not overwritten

When a file already exists under a new role name, CanonKit's install record does
not cover it and its content differs from what CanonKit would write, install
SHALL keep it, report the collision and continue with the other agents. A
symbolic link or a non-file there is always kept. A byte-identical file is
recorded as CanonKit's. Doctor SHALL report that the role is not CanonKit's agent.

#### Scenario: User already has an agent with a role name
- **WHEN** the person has their own `architect` agent and upgrades
- **THEN** their file is unchanged and the output says CanonKit's architect was not installed

### Requirement: Model choices under old names still apply

A model or effort choice keyed by an old name SHALL apply to the renamed agent,
at inspection and at dispatch. An entry under the new name replaces the whole old
entry of the same file. Reading MUST NOT rewrite a choice file. Setting or
clearing a role's choice SHALL also remove its old-named entry from that file.

#### Scenario: Only the old key exists
- **WHEN** the choices name `quinn` with a higher effort
- **THEN** `qa-reviewer` is shown and dispatched with that effort, and the file is unchanged

#### Scenario: Both keys exist
- **WHEN** a file holds entries for both `quinn` and `qa-reviewer`
- **THEN** the `qa-reviewer` entry applies

### Requirement: Old specialist names are accepted by add and remove

`add` and `remove` SHALL accept an old specialist name, act on the role it maps
to and say which role name it is now. Both SHALL delete that role's old-named
copies in the project, edited or not, as `remove` already does with its copies,
and list them, including in a dry run. A plain install MUST NOT touch them.

#### Scenario: Add by old name
- **WHEN** the person runs `add dana`
- **THEN** `data-analyst` is installed in the project and the output names the mapping

#### Scenario: Remove an old installation
- **WHEN** a project holds an installed `dana` and the person runs `remove data-analyst`
- **THEN** the old-named copies are removed and listed

### Requirement: Old names remain recognized in evidence

The definition-of-done gate SHALL recognize a reviewer under its new or old name.
Views of past telemetry SHALL group both names as one role without rewriting
recorded events.

#### Scenario: Kept old reviewer is dispatched
- **WHEN** a session dispatches a kept `gard` agent after editing a gated surface
- **THEN** the gate counts it as an independent review

#### Scenario: History across the upgrade
- **WHEN** the dashboard reads events recorded as `bob` and as `software-engineer`
- **THEN** both appear under the same role
