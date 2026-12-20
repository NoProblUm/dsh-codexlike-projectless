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

The plugin checks the DSH Desktop 0.3.0-rc.4 build and module fingerprints at
runtime. The DSH plugin manager installs the bundle. DSH archives, user
profiles and model logs stay outside release assets.

## 3.0.0 data handling

DSH Connection authorizes exact routes for owner peers only. Keep the test
profile separate from everyday credentials. The plugin checks the operation
token, directory identities and live Session ID, cwd and blank state before
archiving a rejected first send. Unknown delivery retains the resources.
An interrupted check may leave an empty folder. Never assume that an empty
folder or blank Session belongs to the plugin. File system checks and removal
are separate OS calls. Avoid roots other users can modify concurrently.

Virtual drafts bypass the native persistence callback. Moving to a real
project enables DSH storage and can upload files to the destination Session.
Model title generation can send text to the provider you select. Opt-in plugin
diagnostics omit message bodies, attachments and full paths. Native host logs
and provider retention follow their own policies.

无项目草稿只存于内存。切换到真实项目时，DSH 可持久化正文并上传附件。
标题服务会使用所选模型。首发结果不明时保留目录，禁止自动重发。
请使用只有自己可写的根目录，避免并发替换目录。
