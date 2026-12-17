# Why I used AI this way, and what I would improve

## Why
In a monthly check-in, picking three numbers takes seconds. The written comment is the hard part, and it is the part the employee actually reads. Comments tend to go wrong in predictable ways:
- they are vague ("good month, keep it up")
- they contradict the scores (praise for teamwork next to a 2/5 for teamwork)
- they skip the one thing that changed (attendance fell from 4 to 2 and nobody said why)

The employee is then left with a number and no explanation.

So the AI does not score people and does not write reviews on its own. It acts as a **second reader for the manager**: before submitting, it checks the comment against the scores and the past months, points to the exact phrase that is the problem, and offers a rewrite. I split the work deliberately:
- **Code does the arithmetic** (deltas, trends, who needs attention), so numbers are never hallucinated.
- **The AI judges language**, which a rule cannot do well: does this sentence match a 2/5, is this praise specific, does the comment mention the drop.
- **The human decides.** The AI never changes scores, and the manager can ignore its advice. When an example is missing, the AI leaves a `[placeholder]` instead of inventing one, and the form will not submit until it is filled.

On the employee side, the same history becomes a short "what to work on next" list, because a timeline of 4+ comments is hard to turn into action. It is labelled as AI-written, the manager's own words stay visible as the source, and it is cached so it does not cost an AI call on every visit.

Every review stores what the check found and whether the rewrite was used, so it is possible to measure whether the check actually helps rather than assume it does.

## What I would improve with more time
1. **Measure it.** Use the stored `ai_flags` and `ai_suggestion_used` to see which issue types managers accept or ignore, and tune the prompt from that.
2. **Fairness checks across the team:** flag when one manager's comments are consistently harsher or vaguer for some people than for others with the same scores.
3. **Prep for the conversation:** before a 1:1, generate 3 talking points and questions from the last 3 months for the manager.
4. **Evaluation set:** 30–50 hand-labelled comments (contradiction, vague, fine), run on every prompt or model change.
5. **Real auth and roles** (SSO + row-level security), edit history for reviews, multiple managers, and an employee acknowledgement and reply on each review.
6. **Streaming** the rewrite token by token so the check feels instant on slower free-tier models.
