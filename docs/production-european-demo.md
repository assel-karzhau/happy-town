# European production demo dataset

The European demo dataset is deliberately separate from `prisma/seed.ts`. It never reads from the local database and accepts only an explicit `PRODUCTION_DEMO_DATABASE_URL` whose hostname belongs to Neon.

## Dataset

- Teachers: Emma Wilson and Sophie Müller.
- Groups: Little Explorers, Young Learners, English Discoverers and English Advanced.
- 26 fictional students and 26 fictional parents or guardians.
- Four completed lessons per group, attendance, one homework assignment per group, homework statuses, one progress test per group, monthly skill scores, published teacher feedback and learning history.
- Group schedules are recorded in the group note and represented by dated lesson records because the current schema has no schedule table.

All dataset rows use deterministic UUIDs derived from `HT-EURO-DEMO-V1`. Authentication identifiers use the synthetic `990000……` range and are test-only. The script checks every identifier against production before insertion.

## Safe workflow

1. Create and verify a Neon restore point or temporary recovery branch. Record its non-secret reference.
2. Obtain the production connection URL directly from the `assel4/happy-town` Vercel project. Do not copy a local URL and do not print the value.
3. Run an offline structural check:

   ```bash
   npm run db:demo:production -- --offline-plan
   ```

4. Supply `PRODUCTION_DEMO_DATABASE_URL` only in the current shell or an ignored local environment file, then run the read-only production inspection:

   ```bash
   npm run db:demo:production -- --dry-run
   ```

   The dry run prints a non-secret target fingerprint, existing record counts, migration status, conflicts and the planned inserts. It performs no writes.

5. Review the dry-run report. Actual insertion requires all of the following and must be separately approved:

   - `EXPECTED_PRODUCTION_DATABASE_FINGERPRINT` exactly matching the dry run;
   - `PRODUCTION_DEMO_BACKUP_REFERENCE` identifying the verified Neon recovery point;
   - strong passwords supplied through `EURO_DEMO_TEACHER_PASSWORD` and `EURO_DEMO_PARENT_PASSWORD`;
   - `PRODUCTION_DEMO_WRITE_APPROVED=INSERT_HT_EURO_DEMO_V1`;
   - the explicit `--apply` flag.

The apply operation is a single serializable transaction. Any conflict or partial previous dataset aborts the run. A complete previous execution becomes a verified no-op.

## Credentials

Plaintext passwords are never committed, logged or included in the dry-run report. The operator supplies two strong temporary passwords at execution time: one for the two demo teachers and one for the fictional parents. Passwords are hashed with bcrypt cost 12 before insertion. Deliver the passwords through an approved password manager or another private channel; share the synthetic login identifiers separately.
