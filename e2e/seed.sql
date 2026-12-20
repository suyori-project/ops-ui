-- Run once, after Core migrates the isolated test database. No provider
-- account exists. Deferred queue entries remain visible through restart.
BEGIN;
INSERT INTO users (user_id, identity_plugin_id, external_subject, username, display_name)
VALUES (gen_random_uuid(), 'identity_oidc', 'test', 'sample', 'Sample');

INSERT INTO profiles (profile_id, user_id, name)
SELECT gen_random_uuid(), user_id, 'Sample' FROM users;

INSERT INTO profile_tracker_links
    (profile_id, plugin_id, account_handle, encrypted_tokens_aead, aead_nonce, last_synced_at)
SELECT profile_id, 'library_anilist', 'sample', ''::bytea, ''::bytea, now() FROM profiles;

INSERT INTO canonical_media (canonical_id, domain, primary_title)
SELECT gen_random_uuid(), 'anime', 'Sample ' || n FROM generate_series(1, 5) AS n;

INSERT INTO infra_outbox
    (event_id, profile_id, plugin_id, canonical_media_id, topic, payload_json,
     available_at, completed_at, dead_lettered_at, attempts)
SELECT gen_random_uuid(), profile_id, 'library_anilist', canonical_id, 'tracker', '{}',
       now() + interval '1 day',
       CASE WHEN primary_title = 'Sample 5' THEN now() END,
       CASE WHEN primary_title = 'Sample 4' THEN now() END,
       CASE WHEN primary_title = 'Sample 4' THEN 10 ELSE 0 END
FROM profiles CROSS JOIN canonical_media;

INSERT INTO sync_conflicts
    (conflict_id, profile_id, plugin_id, canonical_media_id, field_name, local_value, remote_value)
SELECT gen_random_uuid(), profile_id, 'library_anilist', canonical_id, 'progress_count', '5', '3'
FROM profiles CROSS JOIN canonical_media WHERE primary_title = 'Sample 1';

INSERT INTO playback_traces
    (trace_id, selected_mode, selected_source_plugin_id, transform_worker_plugin_id, decisions_json, evaluated_at)
VALUES
    ('aabb0001-eeee-4000-bbbb-111111111111', 'direct_stream', 'source_http', '',
     '[{"step":"direct_play","candidate_id":"http-1","outcome":"selected","reason":"Compatible container"}]',
     now()),
    ('aabb0002-eeee-4000-bbbb-222222222222', 'lossless_remux', 'source_http', 'worker_ffmpeg',
     '[{"step":"direct_play","candidate_id":"http-2","outcome":"rejected","reason":"Container unsupported"},
       {"step":"remux","candidate_id":"worker_ffmpeg","outcome":"selected","reason":"Preserve original streams"}]',
     now() - interval '1 minute'),
    ('ccdd0003-eeee-4000-bbbb-333333333333', 'lossless_remux', 'source_http', 'worker_ffmpeg',
     '[{"step":"remux","candidate_id":"worker_ffmpeg","outcome":"selected","reason":"Copy audio and video"}]',
     now() - interval '2 minutes');
COMMIT;
