# Security Policy

## Supported versions

Security fixes are provided for the latest tagged release.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub Security Advisories for
this repository. Do not include secrets, API keys, or private Session content
in an issue.

## Security boundary

The Host operation that creates directories is exposed as exact Fetch routes
under DSH's shared `/api` Connection channel, behind its Host/Origin fence and
browser authentication. Plugin routes cap JSON request bodies at 8 MiB for
title preparation and 64 KiB for other operations. The Host pins the workspace
root when preparing a title and uses an operation token for allocation and
rollback. It checks the identity of the directory and its parents before
rollback and uses a nonrecursive removal of the task directory. Files and
directories of unknown ownership are retained.

The plugin checks the DSH Desktop 0.2.2-rc.5 build and module fingerprints at
runtime. The DSH plugin manager installs the bundle. DSH archives, user
profiles and model logs stay outside release assets.
