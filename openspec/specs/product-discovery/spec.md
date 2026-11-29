# product-discovery Specification

## Purpose

Help the existing product owner clarify consequential uncertainty and observable acceptance without imposing discovery ceremony on clear requests.

## Requirements

### Requirement: Proportional product clarification
Product guidance SHALL reuse existing problem, user, outcome, constraints, non-goals and success signals. For MEDIUM/HIGH it SHALL separate confirmed facts, unverified assumptions, approved decisions and genuinely blocking questions, and include relevant negative acceptance paths. Clear requests SHALL proceed without repeated discovery.

#### Scenario: Vague product outcome
- **WHEN** a request has no observable outcome or acceptance criteria
- **THEN** the product owner identifies the missing decision through a focused question or authorized assumption, labels hypotheses and suggests the smallest useful experiment

#### Scenario: Clear small request
- **WHEN** an authorized request already provides adequate criteria
- **THEN** the product owner reuses those criteria without demanding a new PRD, metric or discovery round

### Requirement: Existing requirements stay authoritative
Product guidance SHALL use the selected OpenSpec change and applicable specs as the source of truth where OpenSpec exists, reuse existing requirements elsewhere, and create no parallel brief or PRD repeating those decisions.

#### Scenario: Project uses OpenSpec
- **WHEN** an existing change defines scope and acceptance behavior
- **THEN** product clarification updates or references those artifacts instead of creating competing requirements documents

### Requirement: Suggest an OpenSpec change when qualifying work starts
When the project already uses OpenSpec, no change is selected, and the work is MEDIUM or HIGH and either spans sessions, or has both acceptance criteria and decisions worth keeping, the agent SHALL ask the user whether to explore first (`/opsx:explore`), propose the change (`/opsx:propose`) or continue without a change, with the recommended option first. The agent MUST NOT open a change on its own, MUST NOT ask for LOW work, and MUST NOT suggest adopting OpenSpec in a project that does not use it.

#### Scenario: Qualifying work with no selected change
- **WHEN** MEDIUM or HIGH work that spans sessions starts in an OpenSpec project with no selected change
- **THEN** the agent asks the user to choose explore, propose or continue without a change, and creates nothing until the user answers

#### Scenario: LOW work
- **WHEN** the work is LOW
- **THEN** the agent does not ask about OpenSpec and proceeds inline

#### Scenario: Project without OpenSpec
- **WHEN** the project does not use OpenSpec
- **THEN** the agent makes no OpenSpec suggestion

#### Scenario: User declines
- **WHEN** the user chooses to continue without a change
- **THEN** the agent proceeds and does not ask again for the same work

#### Scenario: Change already selected
- **WHEN** a change is already selected for the work
- **THEN** the agent reuses it and does not ask whether to open one
