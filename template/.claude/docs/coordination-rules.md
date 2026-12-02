# Agent Coordination Rules

1. **Vertical Delegation**: Leadership agents delegate to department leads, who
   delegate to specialists. Never skip a tier for complex decisions.
2. **Horizontal Consultation**: Agents at the same tier may consult each other
   but must not make binding decisions outside their domain.
3. **Conflict Resolution**: When two agents disagree, escalate to the shared
   parent. If no shared parent, escalate to `creative-director` for design
   conflicts or `technical-director` for technical conflicts.
4. **Change Propagation**: When a design change affects multiple domains, the
   `producer` agent coordinates the propagation.
5. **No Unilateral Cross-Domain Changes**: An agent must never modify files
   outside its designated directories without explicit delegation.
6. **Read Design Docs by Section**: A brief names the sections an agent needs
   by heading. Find a heading in a GDD, ADR or the art bible with the Grep
   tool (`^#`, content mode) and Read that range with offset and limit; read a doc
   whole only when the task needs all of it, and say why. `validate-read.sh`
   refuses a whole-file read of a doc over 40 KB.
7. **Nothing Goes Upstream**: Never file, open or comment on an issue or pull
   request in an engine, plugin or vendor repository, even when asked. Write a
   draft (`/bug-report` drafts only) and the user submits it.

## Project Boundary

This project is one of several in a workspace: the games, the tools the studio runs (asset worker, task tracker)
and, above them, the workspace with `template/` and its scripts. Each has its own repository and its own session.

8. **Write only inside this project.** A session, and every agent it spawns, changes only the repository it was
   started in. Other projects at the same level and the workspace are read-only: read their files, docs and
   history for reference, copy an idea into this project, and call a tool through its published interface (the
   asset worker's REST API, the tracker's CLI with this project's own id). Never, in another project or the
   workspace: create, edit, move or delete a file; run `git` commands that write (commit, switch, merge, pull,
   push, stash); install or update packages; start, stop or reconfigure its server; or write its data files.
   This holds when the fix is one line, when the other project blocks this one, and when the user is away.
9. **A change elsewhere is a request.** When this project needs another one to change (a bug in a tool, a
   template file, a shared script, something a sibling game has), file a ticket in `design/template-requests/`
   with its `Target:` line (form in that folder's `README.md`), commit it here, and give the user its ID. The
   target project's own session, or the workspace session, makes the change, and it reaches this project as a
   template version or a tool update. Until then work around it inside this project, or put the task under
   "Needs you"; never patch the other project to get unblocked.
10. **What arrives from the workspace.** The workspace session makes template versions and tool updates, and
   never ports them into this project. This project's own session ports a template version, when the user asks
   here (`CLAUDE.md`, "Template updates"): `sync-template.sh` reads the workspace's template and writes only into
   this project. Tools are updated by the workspace session; ask for a tool change with a ticket.

The `project-boundary` hook refuses the plain cases of rule 8 (a Write or Edit, or a writing shell command, aimed
at the workspace outside this project). A refusal is final: file the ticket, never look for another spelling.

## Subagents

Orchestration and `team-*` skills spawn subagents: independent `Agent` calls go out together, results are
collected before a dependent phase, a BLOCKED agent is surfaced at once, and a partial report beats none. Model
tiers, agent teams and the details: `.claude/docs/subagents.md` (on demand).
