# Continuous integration

## Local checks

Use the versions pinned by `.nvmrc` and the root `package.json`:

```sh
nvm install
nvm use
npm install --global npm@11.21.3 --ignore-scripts
npm ci --ignore-scripts
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run verify:coverage
```

`npm run test:coverage` runs the same Jest suite as `npm test` once, writes `coverage/lcov.info`, and runs focused Node tests for the LCOV verifier. CI uses that command instead of running Jest twice. The coverage configuration includes production TypeScript in `apps/mobile/src` and `packages/domain/src`; the verification script compares every production `.ts` and `.tsx` file against LCOV, then checks that all reported paths exist in the checkout. Its tests prove that a complete report passes and that omitting any expected production file fails.

CI disables dependency lifecycle scripts during npm installation so the build does not execute package-provided install hooks.

## SonarQube Cloud setup

The repository is configured for the EU SonarQube Cloud endpoint, `https://sonarcloud.io`. In the repository's **Settings → Secrets and variables → Actions**:

- Add the analysis token as the repository secret `SONAR_TOKEN`. Keep it out of source files, command output and pull request descriptions.
- Add `https://sonarcloud.io` as the repository secret `SONAR_HOST_URL`.

The project key and organization key are recorded in `sonar-project.properties`. Rotate or revoke an expired token in SonarQube Cloud, then replace the repository secret with the new token. Never print either secret to troubleshoot authentication.

Use CI-based analysis in SonarQube Cloud and turn automatic analysis off. Keep the built-in **Sonar way** Quality Gate on new code: reliability, security and maintainability ratings of A, all new security hotspots reviewed, coverage of at least 80% and duplication at most 3%. SonarQube Cloud's built-in exception applies to coverage and duplication when fewer than 20 new lines are changed. The workflow waits up to five minutes for the gate, so an upload without a completed passing gate does not pass the check.

## First run and required checks

The `PR verification` check runs lint, type checking, tests, LCOV validation and SonarQube Cloud analysis on a trusted pull request to `main`. Pushes to `main` run a fresh analysis. GitHub Actions check details show the analyzed commit SHA; SonarQube Cloud reports the pull request and revision.

For the initial rollout:

1. Confirm the Sonar project uses GitHub Actions, the EU region, the `main` default branch and the `Sonar way` gate.
2. Set the token and both repository variables above.
3. Merge the bootstrap workflow after review. Confirm its `main` run succeeds and that SonarQube Cloud reports the expected revision and coverage.
4. Open a follow-up trusted pull request to verify PR decoration and the Quality Gate on that PR before configuring branch protection.
5. After both runs succeed, configure the `main` ruleset with the owner. Require a pull request and the verified `PR verification` status. Keep approval requirements suitable for the repository's solo maintainer. Do not enable auto-merge.

This workflow does not build, sign, distribute or publish APK or iOS artifacts. No mobile build workflow is configured. A manual dispatch on a non-main ref runs ordinary checks but does not run SonarQube Cloud or produce an artifact.

## Untrusted pull requests

Fork and Dependabot pull requests run the ordinary checks without receiving `SONAR_TOKEN`. Sonar analysis is skipped and the `PR verification` check fails with an explanation, so unscanned code cannot pass the required check. The owner should review the proposed diff, reproduce the vetted change on a trusted branch in this repository, and open a trusted pull request to run the complete checks. Do not use `pull_request_target` to run pull request code with secrets.

## Troubleshooting

- **Authentication or connection fails:** Check that `SONAR_TOKEN` is valid and `SONAR_HOST_URL` is `https://sonarcloud.io`. Rotate or revoke an expired token in SonarQube Cloud, then update the repository secret. Never put either secret in a workflow argument or log.
- **Coverage is missing:** Confirm `npm run test:coverage` generated a non-empty `coverage/lcov.info` before the scan. Fix invalid source paths reported by `npm run verify:coverage`; do not exclude business logic to improve coverage.
- **Quality Gate fails or times out:** Open the SonarQube Cloud project and the `PR verification` run for the same commit SHA. Review reliability, security and maintainability ratings, security hotspots, new-code coverage and duplication, then correct the finding and rerun the PR.
- **Required check is missing or stuck:** Check the Actions workflow run and event/ref first. If a ruleset requires a renamed or misconfigured check, the owner can temporarily remove that requirement, fix the workflow, rerun it on a trusted PR, then restore the verified check. Do not merge while the intended checks are absent.
- **Untrusted pull request:** No scan token is exposed. Follow the trusted-branch procedure above; do not rerun untrusted code under `pull_request_target`.
