# DS60 preflight

- `tools/doctor.sh` PASS; `swift build` PASS.
- `fablion profile check deepseek-flash-1017` OK; 13/13 tasks `deepseek-flash`, fallbacks `[]`.
- `tools/ds60/assert_profile.py` PASS.
- Provider guard tests pass; `FABLION_ALLOWED_PROVIDERS=deepseek`.
- PATH B (no `fablion plan --from-templates` solver), SOUND-B (no derive_cues).
