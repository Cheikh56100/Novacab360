-- NOVACAB 360 — Limiter les types de fichiers acceptés par les deux buckets concernés.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/plain'
]::text[]
WHERE id IN ('documentary-checklists', 'pilotage-procedure-files');
