# TuxChirp Linux reliability review

Based on native command engine `033031173550a9ce89f4c7ea96cc3cc981b93092`. Review material only. The app source in this branch is unchanged.

1. Read [START-HERE.md](START-HERE.md) and the [issue matrix](Issue-Matrix.md).
2. Review [the combined candidate](all-candidates.patch) before applying it on a separate development branch. The two smaller patches are alternatives. Do not stack them. Preserve the repository MIT license and credit Opensky PR 187.
3. See the [engineering research](Research.md) and [synthetic speech comparison](Speech-results.md). Only aggregate results are included.
4. The [renderer smoke test](renderer-smoke.py) uses synthetic media. Real GNOME Wayland testing and keyboard target verification remain outstanding.

No release, PR or deployment is implied by this review branch.
