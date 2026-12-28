# Definition of Done

A feature is done when:

- [ ] Every acceptance criterion is met, with evidence.
- [ ] Automated tests cover the new behavior, and any fixed defect has a regression test.
- [ ] All relevant checks and smoke tests ran on the final version, and actual results are
      reported.
- [ ] The feature was used in a running application, not only compiled.
- [ ] Affected performance budgets were measured and met, or an exception was approved.
- [ ] Architecture boundaries and Accepted ADRs are respected.
- [ ] The code meets the [quality standard](code-quality.md), and nothing was brought to `src/` without the
      evaluation it describes.
- [ ] No user content is transmitted or logged.
- [ ] Third-party material is approved and recorded in the
      [notices](../licensing/third-party-notices.md).
- [ ] Documentation, indexes, and statuses are current.
- [ ] Code review findings are fixed, or explained to the owner.
- [ ] Deviations, limitations, and unverified items are disclosed.
- [ ] The owner has validated the result.

For a [trivial change](workflow.md#trivial-changes): relevant checks pass, documentation is
accurate, and the change is reported. Owner validation is not required.

If an item cannot be met, the work is not done. Report which item and why, and let the owner
decide.
