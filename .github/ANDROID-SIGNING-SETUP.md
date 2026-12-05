# Permanent Android APK signing

The Android catalog release workflow supports the permanent KNMOLLPY signing key.

Add these **repository Actions secrets** once at:
https://github.com/knmollpy/mediachafa-transfer-/settings/secrets/actions

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Entire contents of the private `ANDROID_KEYSTORE_BASE64.txt` backup file |
| `ANDROID_KEYSTORE_PASSWORD` | Contents of the private `keystore-password.txt` backup file |
| `ANDROID_KEY_ALIAS` | `knmollpy` |
| `ANDROID_KEY_PASSWORD` | Same value as `ANDROID_KEYSTORE_PASSWORD` |

The keystore itself must never be committed to GitHub, placed in the APK, or uploaded as a workflow artifact.

Certificate SHA-256:
`0ba53d90b68486b8d6ccde88fa150a00c0dbb336bede6f7a42fc14d4e5f49cfb`

The workflow verifies this exact certificate before publishing a signed APK. Until all four secrets exist, it deliberately labels the workflow artifact as unsigned.
